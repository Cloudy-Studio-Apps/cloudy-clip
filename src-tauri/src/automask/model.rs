//! The bundled SAM 2.1 model: which device runs it, and its sessions, loaded the first time a
//! working size is used and kept warm after.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use super::sam::{Sam, Shared};
use crate::error::{AppError, AppResult};

/// How hard SAM looks: the side of the square picture it works on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(crate) enum Quality {
    Faster,
    Better,
}

impl Quality {
    pub(crate) fn parse(quality: &str) -> AppResult<Self> {
        match quality {
            "faster" => Ok(Self::Faster),
            "better" => Ok(Self::Better),
            other => Err(AppError::InvalidInput(format!(
                "Unknown auto mask quality: {other}"
            ))),
        }
    }

    pub(crate) fn side(self) -> u32 {
        match self {
            Self::Faster => 512,
            Self::Better => 1024,
        }
    }

    fn index(self) -> usize {
        match self {
            Self::Faster => 0,
            Self::Better => 1,
        }
    }
}

/// What the user picked to run on.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Device {
    Auto,
    Gpu,
    Cpu,
}

impl Device {
    pub(crate) fn parse(device: &str) -> AppResult<Self> {
        match device {
            "auto" => Ok(Self::Auto),
            "gpu" => Ok(Self::Gpu),
            "cpu" => Ok(Self::Cpu),
            other => Err(AppError::InvalidInput(format!("Unknown device: {other}"))),
        }
    }
}

/// Why the GPU can't be used, or `None` when it can be tried.
pub(crate) fn gpu_reason(failed: bool) -> Option<String> {
    if !cfg!(windows) {
        return Some("Auto masks run on the CPU on this system.".into());
    }
    failed.then(|| "The GPU couldn't run auto masks, so they run on the CPU.".into())
}

/// Threads ONNX Runtime may use (the encoder is no faster with fewer, per the spike).
pub(crate) fn cores() -> usize {
    std::thread::available_parallelism().map_or(4, usize::from)
}

type Slot = Mutex<Option<Arc<Mutex<Sam>>>>;

/// The model's sessions per working size. One per app.
pub(crate) struct Models {
    dir: PathBuf,
    device: Mutex<Device>,
    gpu_failed: AtomicBool,
    loaded: [Slot; 2],
    /// The parts both sizes share, with the device they're on.
    shared: Mutex<Option<Arc<Shared>>>,
    /// Held while sessions load, one load at a time; never by the slots' readers.
    loading: Mutex<()>,
    notify: Box<dyn Fn(String) + Send + Sync>,
}

impl Models {
    /// `dir` holds the ONNX files; `notify` tells the user something they should know.
    pub(crate) fn new(dir: PathBuf, notify: impl Fn(String) + Send + Sync + 'static) -> Self {
        Self {
            dir,
            device: Mutex::new(Device::Auto),
            gpu_failed: AtomicBool::new(false),
            loaded: [Mutex::new(None), Mutex::new(None)],
            shared: Mutex::new(None),
            loading: Mutex::new(()),
            notify: Box::new(notify),
        }
    }

    pub(crate) fn gpu_failed(&self) -> bool {
        self.gpu_failed.load(Ordering::Relaxed)
    }

    /// Changes the device; sessions load again on it the next time they're used.
    pub(crate) fn set_device(&self, device: Device) -> AppResult<()> {
        if device == Device::Gpu
            && let Some(reason) = gpu_reason(self.gpu_failed())
        {
            return Err(AppError::Unavailable(reason));
        }
        *self.device.lock().map_err(|_| poisoned())? = device;
        self.unload()
    }

    /// Runs `work` on the sessions of a working size, loading them first if needed. Blocking. A
    /// GPU that fails (to load or to run) falls back to the CPU once, and says so.
    pub(crate) fn run<T>(
        &self,
        quality: Quality,
        mut work: impl FnMut(&mut Sam) -> Result<T, String>,
    ) -> AppResult<T> {
        let sam = self.sam(quality)?;
        let mut sam = sam.lock().map_err(|_| poisoned())?;
        match work(&mut sam) {
            Ok(value) => Ok(value),
            // shortcut: any error on the GPU retires it for the session, upgrade when DirectML is tested on Windows to retire only on ort provider errors
            Err(error) if sam.gpu() => {
                drop(sam);
                self.gpu_lost(&error);
                self.unload()?;
                let sam = self.sam(quality)?;
                let mut sam = sam.lock().map_err(|_| poisoned())?;
                work(&mut sam).map_err(AppError::Unavailable)
            }
            Err(error) => Err(AppError::Unavailable(error)),
        }
    }

    /// Drops every session; they load again when next used.
    fn unload(&self) -> AppResult<()> {
        for slot in &self.loaded {
            *slot.lock().map_err(|_| poisoned())? = None;
        }
        *self.shared.lock().map_err(|_| poisoned())? = None;
        Ok(())
    }

    fn sam(&self, quality: Quality) -> AppResult<Arc<Mutex<Sam>>> {
        let slot = &self.loaded[quality.index()];
        let loaded = || slot.lock().map(|s| s.clone()).map_err(|_| poisoned());
        if let Some(sam) = loaded()? {
            return Ok(sam);
        }
        let _loading = self.loading.lock().map_err(|_| poisoned())?;
        if let Some(sam) = loaded()? {
            return Ok(sam);
        }
        let device = *self.device.lock().map_err(|_| poisoned())?;
        let gpu = cfg!(windows) && device != Device::Cpu && !self.gpu_failed();
        let sam = match self.load(quality, gpu) {
            Ok(sam) => sam,
            Err(error) if gpu => {
                self.gpu_lost(&error);
                self.load(quality, false).map_err(AppError::Unavailable)?
            }
            Err(error) => return Err(AppError::Unavailable(error)),
        };
        let sam = Arc::new(Mutex::new(sam));
        // A device changed while loading: used this once, not kept.
        if *self.device.lock().map_err(|_| poisoned())? == device {
            *slot.lock().map_err(|_| poisoned())? = Some(sam.clone());
        }
        Ok(sam)
    }

    /// A working size's own parts, beside the shared ones (loaded first if they're not on `gpu`).
    fn load(&self, quality: Quality, gpu: bool) -> Result<Sam, String> {
        let poisoned = || "Auto mask models are poisoned".to_string();
        let kept = self.shared.lock().map_err(|_| poisoned())?.clone();
        let shared = match kept.filter(|shared| shared.gpu() == gpu) {
            Some(shared) => shared,
            None => {
                let shared = Arc::new(Shared::load(&self.dir, gpu)?);
                *self.shared.lock().map_err(|_| poisoned())? = Some(shared.clone());
                shared
            }
        };
        Sam::load(&self.dir, quality.side(), shared)
    }

    fn gpu_lost(&self, error: &str) {
        eprintln!("[automask] the GPU failed, using the CPU: {error}");
        if !self.gpu_failed.swap(true, Ordering::Relaxed) {
            (self.notify)("The GPU couldn't run auto masks, so they run on the CPU.".into());
        }
    }
}

fn poisoned() -> AppError {
    AppError::Unavailable("Auto mask models are poisoned".into())
}

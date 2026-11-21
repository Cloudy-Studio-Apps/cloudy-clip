//! The bundled SAM 2.1 model: where its files are, which device runs it, and its sessions, loaded
//! the first time a working size is used and kept warm after.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};

use ort::environment::Environment;
use ort::session::Session;
use ort::session::builder::{GraphOptimizationLevel, SessionBuilder};

use super::sam::Sam;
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

/// The model's sessions per working size. One per app.
pub(crate) struct Models {
    dir: PathBuf,
    device: Mutex<Device>,
    gpu_failed: AtomicBool,
    loaded: [Mutex<Option<Arc<Mutex<Sam>>>>; 2],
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
        for slot in &self.loaded {
            *slot.lock().map_err(|_| poisoned())? = None;
        }
        Ok(())
    }

    /// Runs `work` on the sessions of a working size, loading them first if needed. Blocking. A
    /// GPU that fails (to load or to run) falls back to the CPU once, and says so.
    pub(crate) fn run<T>(
        &self,
        quality: Quality,
        mut work: impl FnMut(&mut Sam) -> Result<T, String>,
    ) -> AppResult<T> {
        let sam = self.sam(quality)?;
        let result = work(&mut *sam.lock().map_err(|_| poisoned())?);
        let on_gpu = sam.lock().map_err(|_| poisoned())?.gpu();
        match result {
            Ok(value) => Ok(value),
            Err(error) if on_gpu => {
                self.gpu_lost(&error);
                *self.loaded[quality.index()]
                    .lock()
                    .map_err(|_| poisoned())? = None;
                let sam = self.sam(quality)?;
                let mut sam = sam.lock().map_err(|_| poisoned())?;
                work(&mut sam).map_err(AppError::Unavailable)
            }
            Err(error) => Err(AppError::Unavailable(error)),
        }
    }

    fn sam(&self, quality: Quality) -> AppResult<Arc<Mutex<Sam>>> {
        let mut slot = self.loaded[quality.index()]
            .lock()
            .map_err(|_| poisoned())?;
        if let Some(sam) = slot.as_ref() {
            return Ok(sam.clone());
        }
        let device = *self.device.lock().map_err(|_| poisoned())?;
        let gpu = cfg!(windows) && device != Device::Cpu && !self.gpu_failed();
        let sam = match Sam::load(&self.dir, quality.side(), gpu) {
            Ok(sam) => sam,
            Err(error) if gpu => {
                self.gpu_lost(&error);
                Sam::load(&self.dir, quality.side(), false).map_err(AppError::Unavailable)?
            }
            Err(error) => return Err(AppError::Unavailable(error)),
        };
        let sam = Arc::new(Mutex::new(sam));
        *slot = Some(sam.clone());
        Ok(sam)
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

/// One ONNX Runtime environment per process, as ONNX Runtime wants.
fn environment() -> Result<&'static Environment, String> {
    static ENV: OnceLock<Result<Environment, String>> = OnceLock::new();
    ENV.get_or_init(|| {
        ort::init()
            .with_name("cloudy-clip-automask")
            .build()
            .map_err(|e| e.to_string())
    })
    .as_ref()
    .map_err(Clone::clone)
}

/// Opens one ONNX file on the CPU, or on the GPU (DirectML, Windows only; an error if it can't).
pub(crate) fn open(path: &Path, gpu: bool) -> Result<Session, String> {
    let session = || -> Result<Session, String> {
        let mut builder = Session::builder(environment()?)
            .map_err(|e| e.to_string())?
            .with_optimization_level(GraphOptimizationLevel::Level3)
            .map_err(|e| e.to_string())?
            .with_intra_threads(cores())
            .map_err(|e| e.to_string())?;
        if gpu {
            builder = with_gpu(builder)?;
        }
        builder.commit_from_file(path).map_err(|e| e.to_string())
    };
    session().map_err(|e| format!("{}: {e}", path.display()))
}

#[cfg(windows)]
fn with_gpu(builder: SessionBuilder) -> Result<SessionBuilder, String> {
    // DirectML wants no memory pattern and sequential runs.
    builder
        .with_memory_pattern(false)
        .and_then(|b| b.with_parallel_execution(false))
        .and_then(|b| {
            b.with_execution_providers([ort::ep::DirectML::default().build().error_on_failure()])
        })
        .map_err(|e| e.to_string())
}

#[cfg(not(windows))]
fn with_gpu(_builder: SessionBuilder) -> Result<SessionBuilder, String> {
    Err("No GPU provider on this system".into())
}

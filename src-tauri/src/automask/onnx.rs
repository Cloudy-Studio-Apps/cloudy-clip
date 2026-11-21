//! ONNX Runtime: one environment per process, with one thread pool every session shares, and
//! opening a session on the CPU or the GPU; tensors in and out of a session.

use std::path::Path;
use std::sync::{Mutex, MutexGuard, OnceLock};

use ort::environment::{Environment, GlobalThreadPoolOptions};
use ort::session::builder::{GraphOptimizationLevel, SessionBuilder};
use ort::session::{Session, SessionOutputs};
use ort::value::TensorRef;

use super::model::cores;

/// One environment per process, as ONNX Runtime wants. Its thread pool serves every session, so
/// tracking and picking at once share the cores instead of each taking all of them.
fn environment() -> Result<&'static Environment, String> {
    static ENV: OnceLock<Result<Environment, String>> = OnceLock::new();
    ENV.get_or_init(|| {
        let pool = GlobalThreadPoolOptions::default()
            .with_intra_threads(cores())
            .map_err(|e| e.to_string())?;
        ort::init()
            .with_name("cloudy-clip-automask")
            .with_global_thread_pool(pool)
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

pub(crate) fn lock(session: &Mutex<Session>) -> Result<MutexGuard<'_, Session>, String> {
    session
        .lock()
        .map_err(|_| "An auto mask session is poisoned".to_string())
}

/// A borrowed tensor of a shape.
pub(crate) fn view<'a, T, const N: usize>(
    shape: [usize; N],
    data: &'a [T],
) -> Result<TensorRef<'a, T>, String>
where
    T: ort::value::PrimitiveTensorElementType + Clone + std::fmt::Debug + 'static,
{
    TensorRef::from_array_view((shape, data)).map_err(|e| e.to_string())
}

/// Copies an output out of the session, which owns it until the next run.
pub(crate) fn take(outputs: &SessionOutputs, name: &str) -> Result<Vec<f32>, String> {
    let value = outputs
        .get(name)
        .ok_or_else(|| format!("SAM gave no {name}"))?;
    let (_, data) = value
        .try_extract_tensor::<f32>()
        .map_err(|e| e.to_string())?;
    Ok(data.to_vec())
}

pub(crate) fn first(outputs: &SessionOutputs, name: &str) -> Result<f32, String> {
    take(outputs, name)?
        .first()
        .copied()
        .ok_or_else(|| format!("SAM gave an empty {name}"))
}

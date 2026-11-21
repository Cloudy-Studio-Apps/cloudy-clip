//! The tracking queue: one segment at a time (its own turn, never the media encoder's), each
//! with a cancel by segment name.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;

use tokio::sync::{Semaphore, SemaphorePermit};
use tokio_util::sync::CancellationToken;

use crate::error::{AppError, AppResult};

/// How long quitting waits for a running segment to stop and delete its partial file.
const PATIENCE: Duration = Duration::from_secs(3);

pub(crate) struct Queue {
    turn: Semaphore,
    jobs: Mutex<HashMap<String, CancellationToken>>,
    stopping: CancellationToken,
}

/// A segment in the queue; it leaves it when dropped.
pub(crate) struct Ticket<'a> {
    queue: &'a Queue,
    name: String,
    pub(crate) token: CancellationToken,
}

impl Drop for Ticket<'_> {
    fn drop(&mut self) {
        if let Ok(mut jobs) = self.queue.jobs.lock() {
            jobs.remove(&self.name);
        }
    }
}

impl Default for Queue {
    fn default() -> Self {
        Self {
            turn: Semaphore::new(1),
            jobs: Mutex::default(),
            stopping: CancellationToken::new(),
        }
    }
}

/// What a cancelled segment fails with.
pub(crate) fn cancelled() -> AppError {
    AppError::Unavailable("Cancelled".into())
}

impl Queue {
    /// Puts the segment `name` in the queue, so it can be cancelled from now on.
    pub(crate) fn enter(&self, name: &str) -> AppResult<Ticket<'_>> {
        // Checked under the lock, so a stop that comes now cancels this one too.
        let mut jobs = self.jobs.lock().map_err(|_| cancelled())?;
        if self.stopping.is_cancelled() {
            return Err(cancelled());
        }
        if jobs.contains_key(name) {
            return Err(AppError::InvalidInput(format!(
                "The segment {name} is already being tracked"
            )));
        }
        let token = CancellationToken::new();
        jobs.insert(name.to_owned(), token.clone());
        Ok(Ticket {
            queue: self,
            name: name.to_owned(),
            token,
        })
    }

    /// Waits for the segment's turn, or fails when it is cancelled first.
    pub(crate) async fn turn(&self, ticket: &Ticket<'_>) -> AppResult<SemaphorePermit<'_>> {
        tokio::select! {
            permit = self.turn.acquire() => permit.map_err(|_| cancelled()),
            () = ticket.token.cancelled() => Err(cancelled()),
        }
    }

    /// Cancels the segment `name`; nothing when it isn't queued or running.
    pub(crate) fn cancel(&self, name: &str) {
        if let Some(token) = self
            .jobs
            .lock()
            .ok()
            .and_then(|jobs| jobs.get(name).cloned())
        {
            token.cancel();
        }
    }

    /// Cancels every segment and refuses new ones, then waits (a few seconds at most) until the
    /// running one has stopped.
    pub(crate) async fn stop(&self) {
        self.stopping.cancel();
        if let Ok(jobs) = self.jobs.lock() {
            jobs.values().for_each(CancellationToken::cancel);
        }
        let _ = tokio::time::timeout(PATIENCE, async {
            while self.jobs.lock().is_ok_and(|jobs| !jobs.is_empty()) {
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        })
        .await;
    }
}

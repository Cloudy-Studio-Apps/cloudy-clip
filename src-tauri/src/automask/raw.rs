//! Raw results: per tracked segment, one file in the `masks` storage kind holding each frame's mask
//! probability with SAM's scores. Private to `automask`, never served.
//!
//! Format (little endian): `CCAMRAW1`, width u32, height u32, then per frame in the order it was
//! tracked: at_us u64, score f32, iou f32, area f32, length u32, and `length` bytes of an 8-bit
//! gray PNG (the probability, width x height). Written to `….partial.bin` and renamed when the
//! segment is done, so a file under the final name is always whole; a partial file a crash left
//! is swept with the other partial files of `masks` at startup.

use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::{self, BufReader, BufWriter, ErrorKind, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::SystemTime;

use super::segments::FrameScore;
use crate::media::proxy::cache_stem;

const MAGIC: &[u8; 8] = b"CCAMRAW1";

/// One tracked frame.
pub(crate) struct RawFrame {
    pub at_us: u64,
    pub score: f32,
    pub iou: f32,
    /// The part of the picture with a probability of 0.5 or more.
    pub area: f32,
    /// The probability as an 8-bit gray PNG.
    pub png: Vec<u8>,
}

/// Where the raw results of the segment `name` of `source` are kept. Named by [`cache_stem`], so
/// a `PROXY_RECIPE` bump (or a changed file) leaves them behind and the segment is tracked again.
pub(crate) async fn raw_path(masks: &Path, source: &Path, name: &str) -> Result<PathBuf, String> {
    let stem = cache_stem(source).await?;
    Ok(masks.join(format!("{stem}.automask-raw.{name}.bin")))
}

/// A raw file being written. Dropped before [`RawWriter::finish`], it deletes what it wrote.
pub(crate) struct RawWriter {
    file: Option<BufWriter<File>>,
    partial: PathBuf,
    path: PathBuf,
}

impl RawWriter {
    pub(crate) fn create(path: &Path, width: u32, height: u32) -> io::Result<Self> {
        let partial = path.with_extension("partial.bin");
        let mut file = BufWriter::new(File::create(&partial)?);
        file.write_all(MAGIC)?;
        file.write_all(&width.to_le_bytes())?;
        file.write_all(&height.to_le_bytes())?;
        Ok(Self {
            file: Some(file),
            partial,
            path: path.to_owned(),
        })
    }

    pub(crate) fn push(&mut self, frame: &RawFrame) -> io::Result<()> {
        let file = self.file.as_mut().ok_or(ErrorKind::BrokenPipe)?;
        let length = u32::try_from(frame.png.len()).map_err(|_| ErrorKind::InvalidData)?;
        file.write_all(&frame.at_us.to_le_bytes())?;
        for value in [frame.score, frame.iou, frame.area] {
            file.write_all(&value.to_le_bytes())?;
        }
        file.write_all(&length.to_le_bytes())?;
        file.write_all(&frame.png)
    }

    /// Writes the rest and gives the file its name.
    pub(crate) fn finish(mut self) -> io::Result<()> {
        if let Some(file) = self.file.take() {
            file.into_inner().map_err(|e| e.into_error())?.sync_all()?;
        }
        std::fs::rename(&self.partial, &self.path)
    }
}

impl Drop for RawWriter {
    fn drop(&mut self) {
        if self.file.take().is_some() {
            let _ = std::fs::remove_file(&self.partial);
        }
    }
}

/// A frame's place in a raw file.
struct Entry {
    at_us: u64,
    score: f32,
    iou: f32,
    area: f32,
    length: u32,
    /// Where its PNG starts.
    offset: u64,
}

/// The picture size and the frames of a raw file, without their PNGs.
fn entries(reader: &mut BufReader<File>) -> io::Result<((u32, u32), Vec<Entry>)> {
    let mut head = [0u8; 16];
    reader.read_exact(&mut head)?;
    if &head[..8] != MAGIC {
        return Err(io::Error::new(
            ErrorKind::InvalidData,
            "Not a raw auto mask file",
        ));
    }
    let word = |b: &[u8]| u32::from_le_bytes([b[0], b[1], b[2], b[3]]);
    let size = (word(&head[8..12]), word(&head[12..16]));
    let mut found = Vec::new();
    let mut record = [0u8; 24];
    loop {
        match reader.read_exact(&mut record) {
            Ok(()) => {}
            Err(e) if e.kind() == ErrorKind::UnexpectedEof => return Ok((size, found)),
            Err(e) => return Err(e),
        }
        let float = |b: &[u8]| f32::from_bits(word(b));
        let mut at = [0u8; 8];
        at.copy_from_slice(&record[..8]);
        let length = word(&record[20..24]);
        found.push(Entry {
            at_us: u64::from_le_bytes(at),
            score: float(&record[8..12]),
            iou: float(&record[12..16]),
            area: float(&record[16..20]),
            length,
            offset: reader.stream_position()?,
        });
        reader.seek_relative(i64::from(length))?;
    }
}

/// A frame's PNG, read from where `entries` found it.
fn read_png(reader: &mut BufReader<File>, entry: &Entry) -> io::Result<RawFrame> {
    reader.seek(SeekFrom::Start(entry.offset))?;
    let mut png = vec![0u8; entry.length as usize];
    reader.read_exact(&mut png)?;
    Ok(RawFrame {
        at_us: entry.at_us,
        score: entry.score,
        iou: entry.iou,
        area: entry.area,
        png,
    })
}

/// The picture size and every frame of a raw file, in the order they were tracked.
pub(crate) fn read_all(path: &Path) -> io::Result<((u32, u32), Vec<RawFrame>)> {
    let mut reader = BufReader::new(File::open(path)?);
    let (size, entries) = entries(&mut reader)?;
    let frames = entries.iter().map(|e| read_png(&mut reader, e));
    Ok((size, frames.collect::<io::Result<_>>()?))
}

/// A raw file's frames as last read, with the length and time of change they were read at.
struct Indexed {
    length: u64,
    modified: Option<SystemTime>,
    size: (u32, u32),
    entries: Arc<Vec<Entry>>,
}

/// The frames of the raw files read so far, so reading one frame doesn't scan the whole file, and
/// the raw files this session tracked or made mattes from, which storage's Clear must keep.
#[derive(Default)]
pub(crate) struct RawIndex(Mutex<HashMap<PathBuf, Indexed>>, Mutex<HashSet<PathBuf>>);

impl RawIndex {
    /// The picture size and the frame nearest `at_us`, or `None` when the file has no frame.
    pub(crate) fn frame(
        &self,
        path: &Path,
        at_us: u64,
    ) -> io::Result<Option<((u32, u32), RawFrame)>> {
        let mut reader = BufReader::new(File::open(path)?);
        let meta = reader.get_ref().metadata()?;
        let (length, modified) = (meta.len(), meta.modified().ok());
        let known = self.0.lock().ok().and_then(|known| {
            let found = known.get(path)?;
            (found.length == length && found.modified == modified)
                .then(|| (found.size, found.entries.clone()))
        });
        let (size, entries) = match known {
            Some(known) => known,
            None => {
                let (size, entries) = entries(&mut reader)?;
                let entries = Arc::new(entries);
                if let Ok(mut known) = self.0.lock() {
                    let indexed = Indexed {
                        length,
                        modified,
                        size,
                        entries: entries.clone(),
                    };
                    known.insert(path.to_owned(), indexed);
                }
                (size, entries)
            }
        };
        let Some(entry) = entries.iter().min_by_key(|e| e.at_us.abs_diff(at_us)) else {
            return Ok(None);
        };
        Ok(Some((size, read_png(&mut reader, entry)?)))
    }

    /// Keeps `path` in use for the rest of the session.
    pub(crate) fn hold(&self, path: PathBuf) {
        if let Ok(mut held) = self.1.lock() {
            held.insert(path);
        }
    }

    /// The raw files held or read so far, which storage's Clear keeps.
    pub(crate) fn paths(&self) -> Vec<PathBuf> {
        let mut paths: Vec<PathBuf> = self
            .0
            .lock()
            .map(|known| known.keys().cloned().collect())
            .unwrap_or_default();
        if let Ok(held) = self.1.lock() {
            paths.extend(held.iter().cloned());
        }
        paths
    }
}

/// Every frame's scores, in the order they were tracked.
pub(crate) fn read_scores(path: &Path) -> io::Result<Vec<FrameScore>> {
    let (_, entries) = entries(&mut BufReader::new(File::open(path)?))?;
    Ok(entries
        .into_iter()
        .map(|e| FrameScore {
            at_us: e.at_us,
            score: e.score,
            iou: e.iou,
            area: e.area,
        })
        .collect())
}

/// A raw frame's probability as 8-bit gray, which must be `size`.
pub(crate) fn gray_of(png: &[u8], size: (u32, u32)) -> Result<Vec<u8>, String> {
    let broken = |e: png::DecodingError| format!("A raw auto mask frame is broken: {e}");
    let mut reader = png::Decoder::new(io::Cursor::new(png))
        .read_info()
        .map_err(broken)?;
    let mut gray = vec![0u8; reader.output_buffer_size().unwrap_or(0)];
    let info = reader.next_frame(&mut gray).map_err(broken)?;
    gray.truncate(info.buffer_size());
    if (info.width, info.height) != size || gray.len() != size.0 as usize * size.1 as usize {
        return Err("A raw auto mask frame has the wrong size".into());
    }
    Ok(gray)
}

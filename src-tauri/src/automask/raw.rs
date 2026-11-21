//! Raw results: per tracked segment, one file beside the proxies holding each frame's mask
//! probability with SAM's scores. Private to `automask`, never served.
//!
//! Format (little endian): `CCAMRAW1`, width u32, height u32, then per frame in the order it was
//! tracked: at_us u64, score f32, iou f32, area f32, length u32, and `length` bytes of an 8-bit
//! gray PNG (the probability, width x height). Written to `<name>.partial` and renamed when the
//! segment is done, so a file under the final name is always whole.

use std::fs::File;
use std::io::{self, BufReader, BufWriter, ErrorKind, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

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

/// Where the raw results of the segment `name` of `source` are kept.
pub(crate) async fn raw_path(
    cache_dir: &Path,
    source: &Path,
    name: &str,
) -> Result<PathBuf, String> {
    let stem = cache_stem(source).await?;
    Ok(cache_dir.join(format!("{stem}.automask-raw.{name}.bin")))
}

/// A raw file being written. Dropped before [`RawWriter::finish`], it deletes what it wrote.
pub(crate) struct RawWriter {
    file: Option<BufWriter<File>>,
    partial: PathBuf,
    path: PathBuf,
}

impl RawWriter {
    pub(crate) fn create(path: &Path, width: u32, height: u32) -> io::Result<Self> {
        let partial = path.with_extension("bin.partial");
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

/// The picture size and the frame nearest `at_us`, or `None` when the file has no frame.
pub(crate) fn read_frame(path: &Path, at_us: u64) -> io::Result<Option<((u32, u32), RawFrame)>> {
    let mut reader = BufReader::new(File::open(path)?);
    let (size, entries) = entries(&mut reader)?;
    let Some(entry) = entries.into_iter().min_by_key(|e| e.at_us.abs_diff(at_us)) else {
        return Ok(None);
    };
    reader.seek(SeekFrom::Start(entry.offset))?;
    let mut png = vec![0u8; entry.length as usize];
    reader.read_exact(&mut png)?;
    let frame = RawFrame {
        at_us: entry.at_us,
        score: entry.score,
        iou: entry.iou,
        area: entry.area,
        png,
    };
    Ok(Some((size, frame)))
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

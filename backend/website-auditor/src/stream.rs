use super::*;
use tokio::sync::mpsc::Sender;

pub struct Progress<'a> {
    output: &'a Sender<String>,
    seq: usize,
    count: usize,
}

impl<'a> Progress<'a> {
    pub fn new(output: &'a Sender<String>) -> Self {
        Self {
            output,
            seq: 0,
            count: 0,
        }
    }

    async fn emit(&mut self, mut event: serde_json::Value) -> Result<(), ScanError> {
        self.seq += 1;
        event["version"] = 2.into();
        event["seq"] = self.seq.into();
        self.output
            .send(format!("{event}\n"))
            .await
            .map_err(|_| ScanError::Unavailable)
    }

    pub async fn request(&mut self, stage: &str) -> Result<(), ScanError> {
        self.emit(serde_json::json!({"stage":stage})).await
    }

    pub async fn batch(&mut self, stage: &str, checks: &[CheckResult]) -> Result<(), ScanError> {
        for chunk in checks.chunks(24) {
            self.count += chunk.len();
            self.emit(serde_json::json!({"stage":stage, "checks":chunk}))
                .await?;
        }
        Ok(())
    }

    pub async fn finish(&mut self, start: Instant) -> Result<(), ScanError> {
        let timestamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        self.emit(serde_json::json!({"stage":"done", "count":self.count, "checked_at_unix":timestamp, "duration_ms":start.elapsed().as_millis()})).await
    }
}

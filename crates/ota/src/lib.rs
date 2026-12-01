//! Attendo-style self-hosted OTA Update System for React Native + Rust mobile apps.
//!
//! Enforces:
//! - Runtime version compatibility (JS/asset OTA never loads on an incompatible native Rust/Stockfish binary)
//! - Deterministic staged rollouts per `device_id`
//! - Ed25519 signed manifests + SHA-256 bundle integrity verification
//! - Mandatory updates, explicit rollbacks, and telemetry-driven auto-halt

use chrono::{DateTime, Utc};
use ed25519_dalek::{Signature, Signer, SigningKey, Verifier, VerifyingKey};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::sync::Arc;
use thiserror::Error;
use tokio::sync::RwLock;
use uuid::Uuid;

#[derive(Debug, Error)]
pub enum OtaError {
    #[error("release not found: {0}")]
    NotFound(Uuid),
    #[error("invalid signing key: {0}")]
    InvalidKey(String),
    #[error("invalid signature")]
    InvalidSignature,
    #[error("invalid rollout percentage {0}: must be 0..=100")]
    InvalidRollout(u8),
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "lowercase")]
pub enum OtaPlatform {
    Ios,
    Android,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "lowercase")]
pub enum OtaChannel {
    Production,
    Staging,
    Beta,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OtaRelease {
    pub id: Uuid,
    pub channel: OtaChannel,
    pub platform: OtaPlatform,
    pub runtime_version: String,
    pub bundle_version: String,
    pub bundle_url: String,
    pub sha256_hex: String,
    pub size_bytes: u64,
    pub rollout_percentage: u8,
    pub is_mandatory: bool,
    pub is_rollback: bool,
    pub is_active: bool,
    pub release_notes: String,
    pub created_at: DateTime<Utc>,
    pub applied_count: u64,
    pub rollback_count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateReleaseRequest {
    pub channel: OtaChannel,
    pub platform: OtaPlatform,
    pub runtime_version: String,
    pub bundle_version: String,
    pub bundle_url: String,
    pub sha256_hex: String,
    pub size_bytes: u64,
    pub rollout_percentage: u8,
    pub is_mandatory: bool,
    pub is_rollback: bool,
    pub release_notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ManifestQuery {
    pub platform: OtaPlatform,
    pub channel: OtaChannel,
    pub runtime_version: String,
    pub current_bundle_version: String,
    pub device_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OtaManifestPayload {
    pub release_id: Uuid,
    pub channel: OtaChannel,
    pub platform: OtaPlatform,
    pub runtime_version: String,
    pub bundle_version: String,
    pub bundle_url: String,
    pub sha256_hex: String,
    pub size_bytes: u64,
    pub is_mandatory: bool,
    pub is_rollback: bool,
    pub release_notes: String,
    pub issued_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ManifestResponse {
    pub update_available: bool,
    pub manifest: Option<OtaManifestPayload>,
    pub signature_hex: Option<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TelemetryEventType {
    Downloaded,
    Applied,
    Rollback,
    Failed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OtaTelemetryEvent {
    pub release_id: Uuid,
    pub device_id: String,
    pub event: TelemetryEventType,
    pub error_message: Option<String>,
}

/// Compute a deterministic 0..100 rollout bucket for a `(release_id, device_id)` pair.
pub fn rollout_bucket(release_id: Uuid, device_id: &str) -> u8 {
    let mut hasher = Sha256::new();
    hasher.update(release_id.as_bytes());
    hasher.update(b":");
    hasher.update(device_id.as_bytes());
    let digest = hasher.finalize();
    let val = u32::from_be_bytes([digest[0], digest[1], digest[2], digest[3]]);
    (val % 100) as u8
}

pub fn sign_payload(signing_key: &SigningKey, payload: &OtaManifestPayload) -> Result<String, OtaError> {
    let canonical = serde_json::to_vec(payload)
        .map_err(|e| OtaError::InvalidKey(format!("serialization failed: {e}")))?;
    let sig = signing_key.sign(&canonical);
    Ok(hex::encode(sig.to_bytes()))
}

pub fn verify_payload(
    verifying_key: &VerifyingKey,
    payload: &OtaManifestPayload,
    signature_hex: &str,
) -> Result<(), OtaError> {
    let bytes = hex::decode(signature_hex).map_err(|_| OtaError::InvalidSignature)?;
    let sig_bytes: [u8; 64] = bytes.try_into().map_err(|_| OtaError::InvalidSignature)?;
    let sig = Signature::from_bytes(&sig_bytes);
    let canonical = serde_json::to_vec(payload).map_err(|_| OtaError::InvalidSignature)?;
    verifying_key
        .verify(&canonical, &sig)
        .map_err(|_| OtaError::InvalidSignature)
}

#[derive(Clone)]
pub struct OtaService {
    releases: Arc<RwLock<HashMap<Uuid, OtaRelease>>>,
    signing_key: Option<Arc<SigningKey>>,
}

impl Default for OtaService {
    fn default() -> Self {
        Self::new(None)
    }
}

impl OtaService {
    pub fn new(signing_key: Option<SigningKey>) -> Self {
        Self {
            releases: Arc::new(RwLock::new(HashMap::new())),
            signing_key: signing_key.map(Arc::new),
        }
    }

    pub fn from_hex_key(private_key_hex: &str) -> Result<Self, OtaError> {
        let trimmed = private_key_hex.trim();
        if trimmed.is_empty() {
            return Ok(Self::new(None));
        }
        let bytes = hex::decode(trimmed)
            .map_err(|e| OtaError::InvalidKey(format!("invalid hex: {e}")))?;
        let key_bytes: [u8; 32] = bytes
            .try_into()
            .map_err(|_| OtaError::InvalidKey("expected 32-byte Ed25519 seed".to_string()))?;
        let signing_key = SigningKey::from_bytes(&key_bytes);
        Ok(Self::new(Some(signing_key)))
    }

    pub async fn publish_release(&self, req: CreateReleaseRequest) -> Result<OtaRelease, OtaError> {
        if req.rollout_percentage > 100 {
            return Err(OtaError::InvalidRollout(req.rollout_percentage));
        }

        let release = OtaRelease {
            id: Uuid::new_v4(),
            channel: req.channel,
            platform: req.platform,
            runtime_version: req.runtime_version,
            bundle_version: req.bundle_version,
            bundle_url: req.bundle_url,
            sha256_hex: req.sha256_hex,
            size_bytes: req.size_bytes,
            rollout_percentage: req.rollout_percentage,
            is_mandatory: req.is_mandatory,
            is_rollback: req.is_rollback,
            is_active: true,
            release_notes: req.release_notes,
            created_at: Utc::now(),
            applied_count: 0,
            rollback_count: 0,
        };

        let mut guard = self.releases.write().await;
        guard.insert(release.id, release.clone());
        Ok(release)
    }

    pub async fn list_releases(&self) -> Vec<OtaRelease> {
        let guard = self.releases.read().await;
        let mut items: Vec<OtaRelease> = guard.values().cloned().collect();
        items.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        items
    }

    pub async fn deactivate_release(&self, release_id: Uuid) -> Result<OtaRelease, OtaError> {
        let mut guard = self.releases.write().await;
        let rel = guard
            .get_mut(&release_id)
            .ok_or(OtaError::NotFound(release_id))?;
        rel.is_active = false;
        Ok(rel.clone())
    }

    pub async fn record_telemetry(&self, event: OtaTelemetryEvent) -> Result<OtaRelease, OtaError> {
        let mut guard = self.releases.write().await;
        let rel = guard
            .get_mut(&event.release_id)
            .ok_or(OtaError::NotFound(event.release_id))?;

        match event.event {
            TelemetryEventType::Applied => rel.applied_count += 1,
            TelemetryEventType::Rollback | TelemetryEventType::Failed => {
                rel.rollback_count += 1;
                // Auto-halt bad rollout if rollbacks spike past safety threshold
                let total = rel.applied_count + rel.rollback_count;
                if rel.rollback_count >= 5 && total > 0 && (rel.rollback_count * 100 / total) >= 20 {
                    rel.is_active = false;
                }
            }
            TelemetryEventType::Downloaded => {}
        }
        Ok(rel.clone())
    }

    pub async fn check_manifest(&self, query: &ManifestQuery) -> Result<ManifestResponse, OtaError> {
        let guard = self.releases.read().await;
        let mut candidates: Vec<&OtaRelease> = guard
            .values()
            .filter(|r| {
                r.is_active
                    && r.platform == query.platform
                    && r.channel == query.channel
                    && r.runtime_version == query.runtime_version
            })
            .collect();

        candidates.sort_by(|a, b| b.created_at.cmp(&a.created_at));

        let Some(latest) = candidates.into_iter().next() else {
            return Ok(ManifestResponse {
                update_available: false,
                manifest: None,
                signature_hex: None,
            });
        };

        if latest.bundle_version == query.current_bundle_version {
            return Ok(ManifestResponse {
                update_available: false,
                manifest: None,
                signature_hex: None,
            });
        }

        if !latest.is_rollback && rollout_bucket(latest.id, &query.device_id) >= latest.rollout_percentage {
            return Ok(ManifestResponse {
                update_available: false,
                manifest: None,
                signature_hex: None,
            });
        }

        let payload = OtaManifestPayload {
            release_id: latest.id,
            channel: latest.channel,
            platform: latest.platform,
            runtime_version: latest.runtime_version.clone(),
            bundle_version: latest.bundle_version.clone(),
            bundle_url: latest.bundle_url.clone(),
            sha256_hex: latest.sha256_hex.clone(),
            size_bytes: latest.size_bytes,
            is_mandatory: latest.is_mandatory,
            is_rollback: latest.is_rollback,
            release_notes: latest.release_notes.clone(),
            issued_at: Utc::now(),
        };

        let signature_hex = match &self.signing_key {
            Some(key) => Some(sign_payload(key, &payload)?),
            None => None,
        };

        Ok(ManifestResponse {
            update_available: true,
            manifest: Some(payload),
            signature_hex,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn signed_manifest_and_rollout_gate_work() {
        let seed = [7u8; 32];
        let signing_key = SigningKey::from_bytes(&seed);
        let verifying_key = signing_key.verifying_key();
        let service = OtaService::new(Some(signing_key));

        let release = service
            .publish_release(CreateReleaseRequest {
                channel: OtaChannel::Production,
                platform: OtaPlatform::Ios,
                runtime_version: "1.0.0".to_string(),
                bundle_version: "1.0.1".to_string(),
                bundle_url: "https://cdn.example.com/ota/1.0.1.zip".to_string(),
                sha256_hex: "abc123".to_string(),
                size_bytes: 1024,
                rollout_percentage: 100,
                is_mandatory: false,
                is_rollback: false,
                release_notes: "Improved tactical board".to_string(),
            })
            .await
            .expect("publish");

        let resp = service
            .check_manifest(&ManifestQuery {
                platform: OtaPlatform::Ios,
                channel: OtaChannel::Production,
                runtime_version: "1.0.0".to_string(),
                current_bundle_version: "1.0.0".to_string(),
                device_id: "device-42".to_string(),
            })
            .await
            .expect("check");

        assert!(resp.update_available);
        let manifest = resp.manifest.expect("manifest");
        assert_eq!(manifest.release_id, release.id);
        let sig = resp.signature_hex.expect("sig");
        verify_payload(&verifying_key, &manifest, &sig).expect("valid signature");
    }

    #[tokio::test]
    async fn runtime_version_mismatch_blocks_update() {
        let service = OtaService::default();
        service
            .publish_release(CreateReleaseRequest {
                channel: OtaChannel::Production,
                platform: OtaPlatform::Android,
                runtime_version: "2.0.0".to_string(),
                bundle_version: "2.0.1".to_string(),
                bundle_url: "https://cdn.example.com/ota/2.0.1.zip".to_string(),
                sha256_hex: "def456".to_string(),
                size_bytes: 2048,
                rollout_percentage: 100,
                is_mandatory: true,
                is_rollback: false,
                release_notes: "Requires native v2".to_string(),
            })
            .await
            .expect("publish");

        let resp = service
            .check_manifest(&ManifestQuery {
                platform: OtaPlatform::Android,
                channel: OtaChannel::Production,
                runtime_version: "1.0.0".to_string(),
                current_bundle_version: "1.0.0".to_string(),
                device_id: "device-1".to_string(),
            })
            .await
            .expect("check");

        assert!(!resp.update_available);
    }

    #[tokio::test]
    async fn telemetry_auto_halts_bad_release() {
        let service = OtaService::default();
        let release = service
            .publish_release(CreateReleaseRequest {
                channel: OtaChannel::Production,
                platform: OtaPlatform::Android,
                runtime_version: "1.0.0".to_string(),
                bundle_version: "1.0.2".to_string(),
                bundle_url: "https://cdn.example.com/ota/1.0.2.zip".to_string(),
                sha256_hex: "bad999".to_string(),
                size_bytes: 512,
                rollout_percentage: 100,
                is_mandatory: false,
                is_rollback: false,
                release_notes: "Bad bundle".to_string(),
            })
            .await
            .expect("publish");

        for i in 0..5 {
            let updated = service
                .record_telemetry(OtaTelemetryEvent {
                    release_id: release.id,
                    device_id: format!("dev-{i}"),
                    event: TelemetryEventType::Rollback,
                    error_message: Some("boot crash".to_string()),
                })
                .await
                .expect("telemetry");
            if i == 4 {
                assert!(!updated.is_active);
            }
        }
    }
}

//! Chess.com Public API integration behind a provider-agnostic `ChessProvider` trait.

use anyhow::{Context, Result};
use async_trait::async_trait;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ProviderError {
    #[error("player '{0}' not found")]
    NotFound(String),
    #[error("rate limited by upstream provider")]
    RateLimited,
    #[error("upstream request failed: {0}")]
    Upstream(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlayerProfile {
    pub username: String,
    pub player_id: Option<u64>,
    pub title: Option<String>,
    pub avatar: Option<String>,
    pub country: Option<String>,
    pub status: Option<String>,
    pub followers: Option<u64>,
    pub is_streamer: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameArchive {
    pub url: String,
    pub year: u32,
    pub month: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChessGame {
    pub uuid: Option<String>,
    pub url: String,
    pub pgn: Option<String>,
    pub time_control: Option<String>,
    pub time_class: Option<String>,
    pub end_time: Option<u64>,
    pub rated: Option<bool>,
    pub rules: Option<String>,
    pub white: Option<GamePlayer>,
    pub black: Option<GamePlayer>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GamePlayer {
    pub username: String,
    pub rating: Option<i32>,
    pub result: Option<String>,
}

#[async_trait]
pub trait ChessProvider: Send + Sync {
    async fn get_profile(&self, username: &str) -> Result<PlayerProfile>;
    async fn get_archives(&self, username: &str) -> Result<Vec<GameArchive>>;
    async fn get_games(&self, archive: &GameArchive) -> Result<Vec<ChessGame>>;
}

#[derive(Clone)]
pub struct ChessComProvider {
    client: Client,
    base_url: String,
}

impl ChessComProvider {
    pub fn new(user_agent: impl Into<String>) -> Result<Self> {
        let client = Client::builder()
            .user_agent(user_agent.into())
            .build()
            .context("failed to build reqwest client for Chess.com")?;
        Ok(Self {
            client,
            base_url: "https://api.chess.com".to_string(),
        })
    }

    pub fn with_base_url(user_agent: impl Into<String>, base_url: impl Into<String>) -> Result<Self> {
        let mut provider = Self::new(user_agent)?;
        provider.base_url = base_url.into().trim_end_matches('/').to_string();
        Ok(provider)
    }
}

#[derive(Debug, Deserialize)]
struct ArchivesResponse {
    archives: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct MonthlyGamesResponse {
    games: Vec<ChessGame>,
}

fn parse_archive_url(url: &str) -> Option<GameArchive> {
    let parts: Vec<&str> = url.trim_end_matches('/').split('/').collect();
    if parts.len() < 2 {
        return None;
    }
    let month: u32 = parts[parts.len() - 1].parse().ok()?;
    let year: u32 = parts[parts.len() - 2].parse().ok()?;
    Some(GameArchive {
        url: url.to_string(),
        year,
        month,
    })
}

#[async_trait]
impl ChessProvider for ChessComProvider {
    async fn get_profile(&self, username: &str) -> Result<PlayerProfile> {
        let normalized = username.trim().to_lowercase();
        let url = format!("{}/pub/player/{}", self.base_url, normalized);
        let resp = self.client.get(&url).send().await?;

        if resp.status() == reqwest::StatusCode::NOT_FOUND {
            return Err(ProviderError::NotFound(normalized).into());
        }
        if resp.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
            return Err(ProviderError::RateLimited.into());
        }
        if !resp.status().is_success() {
            return Err(ProviderError::Upstream(format!("status {}", resp.status())).into());
        }

        let profile: PlayerProfile = resp.json().await.context("invalid profile JSON")?;
        Ok(profile)
    }

    async fn get_archives(&self, username: &str) -> Result<Vec<GameArchive>> {
        let normalized = username.trim().to_lowercase();
        let url = format!("{}/pub/player/{}/games/archives", self.base_url, normalized);
        let resp = self.client.get(&url).send().await?;

        if resp.status() == reqwest::StatusCode::NOT_FOUND {
            return Err(ProviderError::NotFound(normalized).into());
        }
        if resp.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
            return Err(ProviderError::RateLimited.into());
        }
        if !resp.status().is_success() {
            return Err(ProviderError::Upstream(format!("status {}", resp.status())).into());
        }

        let parsed: ArchivesResponse = resp.json().await.context("invalid archives JSON")?;
        let archives = parsed
            .archives
            .into_iter()
            .filter_map(|u| parse_archive_url(&u))
            .collect();
        Ok(archives)
    }

    async fn get_games(&self, archive: &GameArchive) -> Result<Vec<ChessGame>> {
        let resp = self.client.get(&archive.url).send().await?;

        if resp.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
            return Err(ProviderError::RateLimited.into());
        }
        if !resp.status().is_success() {
            return Err(ProviderError::Upstream(format!("status {}", resp.status())).into());
        }

        let parsed: MonthlyGamesResponse = resp.json().await.context("invalid games JSON")?;
        Ok(parsed.games)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_chesscom_archive_url() {
        let url = "https://api.chess.com/pub/player/hikaru/games/2026/11";
        let archive = parse_archive_url(url).expect("valid archive url");
        assert_eq!(archive.year, 2026);
        assert_eq!(archive.month, 11);
        assert_eq!(archive.url, url);
    }
}

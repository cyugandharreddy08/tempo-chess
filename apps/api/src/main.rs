//! Modular monolith Axum API server for the AI-powered Chess Platform
//! and self-hosted Attendo-style OTA update service.

use axum::{
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use chess_core::{apply_move, inspect_position, parse_pgn, parse_position};
use chesscom::{ChessComProvider, ChessProvider, ProviderError};
use ota::{CreateReleaseRequest, ManifestQuery, OtaError, OtaService, OtaTelemetryEvent};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;
use std::sync::Arc;
use tower_http::{cors::CorsLayer, trace::TraceLayer};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};
use uuid::Uuid;

#[derive(Clone)]
struct AppState {
    chesscom: Arc<ChessComProvider>,
    ota: Arc<OtaService>,
    ota_admin_token: String,
}

#[derive(Debug, Serialize)]
struct ApiResponse<T: Serialize> {
    success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    data: Option<T>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

impl<T: Serialize> ApiResponse<T> {
    fn ok(data: T) -> Json<Self> {
        Json(Self {
            success: true,
            data: Some(data),
            error: None,
        })
    }
}

struct ApiError {
    status: StatusCode,
    message: String,
}

impl ApiError {
    fn new(status: StatusCode, message: impl Into<String>) -> Self {
        Self {
            status,
            message: message.into(),
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let body = Json(ApiResponse::<()> {
            success: false,
            data: None,
            error: Some(self.message),
        });
        (self.status, body).into_response()
    }
}

#[derive(Serialize)]
struct HealthData {
    status: &'static str,
    service: &'static str,
    version: &'static str,
}

async fn health() -> impl IntoResponse {
    ApiResponse::ok(HealthData {
        status: "ok",
        service: "chess_api",
        version: env!("CARGO_PKG_VERSION"),
    })
}

#[derive(Deserialize)]
struct InspectRequest {
    fen: Option<String>,
}

async fn chess_inspect(Json(req): Json<InspectRequest>) -> Result<impl IntoResponse, ApiError> {
    let pos = parse_position(req.fen.as_deref())
        .map_err(|e| ApiError::new(StatusCode::BAD_REQUEST, e.to_string()))?;
    Ok(ApiResponse::ok(inspect_position(&pos)))
}

#[derive(Deserialize)]
struct MoveRequest {
    fen: Option<String>,
    #[serde(rename = "move")]
    mv: String,
}

async fn chess_move(Json(req): Json<MoveRequest>) -> Result<impl IntoResponse, ApiError> {
    let outcome = apply_move(req.fen.as_deref(), &req.mv)
        .map_err(|e| ApiError::new(StatusCode::BAD_REQUEST, e.to_string()))?;
    Ok(ApiResponse::ok(outcome))
}

#[derive(Deserialize)]
struct PgnRequest {
    pgn: String,
}

async fn chess_pgn_parse(Json(req): Json<PgnRequest>) -> Result<impl IntoResponse, ApiError> {
    let parsed = parse_pgn(&req.pgn)
        .map_err(|e| ApiError::new(StatusCode::BAD_REQUEST, e.to_string()))?;
    Ok(ApiResponse::ok(parsed))
}

async fn chesscom_profile(
    State(state): State<AppState>,
    Path(username): Path<String>,
) -> Result<impl IntoResponse, ApiError> {
    match state.chesscom.get_profile(&username).await {
        Ok(profile) => Ok(ApiResponse::ok(profile)),
        Err(err) => {
            let status = if let Some(ProviderError::NotFound(_)) = err.downcast_ref() {
                StatusCode::NOT_FOUND
            } else if let Some(ProviderError::RateLimited) = err.downcast_ref() {
                StatusCode::TOO_MANY_REQUESTS
            } else {
                StatusCode::BAD_GATEWAY
            };
            Err(ApiError::new(status, err.to_string()))
        }
    }
}

async fn chesscom_archives(
    State(state): State<AppState>,
    Path(username): Path<String>,
) -> Result<impl IntoResponse, ApiError> {
    match state.chesscom.get_archives(&username).await {
        Ok(archives) => Ok(ApiResponse::ok(archives)),
        Err(err) => {
            let status = if let Some(ProviderError::NotFound(_)) = err.downcast_ref() {
                StatusCode::NOT_FOUND
            } else if let Some(ProviderError::RateLimited) = err.downcast_ref() {
                StatusCode::TOO_MANY_REQUESTS
            } else {
                StatusCode::BAD_GATEWAY
            };
            Err(ApiError::new(status, err.to_string()))
        }
    }
}

fn require_ota_admin(headers: &HeaderMap, expected: &str) -> Result<(), ApiError> {
    let provided = headers
        .get("x-ota-admin-token")
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();
    if expected.is_empty() || provided != expected {
        return Err(ApiError::new(StatusCode::UNAUTHORIZED, "invalid OTA admin token"));
    }
    Ok(())
}

async fn ota_check_manifest(
    State(state): State<AppState>,
    Query(query): Query<ManifestQuery>,
) -> Result<impl IntoResponse, ApiError> {
    let manifest = state
        .ota
        .check_manifest(&query)
        .await
        .map_err(|e| ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    Ok(ApiResponse::ok(manifest))
}

async fn ota_list_releases(State(state): State<AppState>) -> impl IntoResponse {
    let releases = state.ota.list_releases().await;
    ApiResponse::ok(releases)
}

async fn ota_publish_release(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<CreateReleaseRequest>,
) -> Result<impl IntoResponse, ApiError> {
    require_ota_admin(&headers, &state.ota_admin_token)?;
    let release = state.ota.publish_release(req).await.map_err(|e| match e {
        OtaError::InvalidRollout(_) => ApiError::new(StatusCode::BAD_REQUEST, e.to_string()),
        _ => ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    })?;
    Ok((StatusCode::CREATED, ApiResponse::ok(release)))
}

async fn ota_deactivate_release(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(release_id): Path<Uuid>,
) -> Result<impl IntoResponse, ApiError> {
    require_ota_admin(&headers, &state.ota_admin_token)?;
    let release = state
        .ota
        .deactivate_release(release_id)
        .await
        .map_err(|e| match e {
            OtaError::NotFound(_) => ApiError::new(StatusCode::NOT_FOUND, e.to_string()),
            _ => ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
        })?;
    Ok(ApiResponse::ok(release))
}

async fn ota_record_telemetry(
    State(state): State<AppState>,
    Json(event): Json<OtaTelemetryEvent>,
) -> Result<impl IntoResponse, ApiError> {
    let release = state
        .ota
        .record_telemetry(event)
        .await
        .map_err(|e| match e {
            OtaError::NotFound(_) => ApiError::new(StatusCode::NOT_FOUND, e.to_string()),
            _ => ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
        })?;
    Ok(ApiResponse::ok(release))
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,chess_api=debug,ota=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let user_agent = std::env::var("CHESSCOM_USER_AGENT")
        .unwrap_or_else(|_| "ChessPlatform/0.1 (contact@chessplatform.local)".to_string());
    let chesscom = Arc::new(ChessComProvider::new(user_agent)?);

    let ota_key_hex = std::env::var("OTA_SIGNING_PRIVATE_KEY_HEX").unwrap_or_default();
    let ota = Arc::new(OtaService::from_hex_key(&ota_key_hex)?);
    let ota_admin_token =
        std::env::var("OTA_ADMIN_TOKEN").unwrap_or_else(|_| "dev-ota-admin-token-change-me".to_string());

    let state = AppState {
        chesscom,
        ota,
        ota_admin_token,
    };

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/v1/chess/inspect", post(chess_inspect))
        .route("/api/v1/chess/move", post(chess_move))
        .route("/api/v1/chess/pgn/parse", post(chess_pgn_parse))
        .route("/api/v1/chesscom/profile/{username}", get(chesscom_profile))
        .route("/api/v1/chesscom/archives/{username}", get(chesscom_archives))
        .route("/api/v1/ota/manifest", get(ota_check_manifest))
        .route("/api/v1/ota/releases", get(ota_list_releases).post(ota_publish_release))
        .route("/api/v1/ota/releases/{id}/deactivate", post(ota_deactivate_release))
        .route("/api/v1/ota/telemetry", post(ota_record_telemetry))
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let host = std::env::var("API_HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
    let port: u16 = std::env::var("API_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);
    let addr: SocketAddr = format!("{host}:{port}").parse()?;

    tracing::info!(%addr, "starting chess_api server");
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;
    Ok(())
}

# Chess Platform Architecture

## Overview
- **Mobile App (`apps/mobile`)**: React Native + Expo TypeScript app with a 5-tab navigation (`Home`, `Play`, `Analyze`, `Learn`, `Profile`), interactive chessboard, Personal Chess Intelligence Weakness Radar, and Attendo-style OTA update client.
- **Rust Core (`crates/chess_core`)**: Legal move generation, FEN snapshots, SAN/UCI validation, and PGN parsing powered by `shakmaty` and `pgn-reader`.
- **Chess.com Provider (`crates/chesscom`)**: `ChessProvider` trait + `ChessComProvider` for public profile & archive retrieval.
- **OTA Update Service (`crates/ota`)**: Self-hosted Attendo-style OTA update system with:
  - `runtime_version` gating (ensures JS/asset updates never run on incompatible native Rust/Stockfish binaries)
  - Ed25519 signed manifests + SHA-256 bundle verification
  - Deterministic staged rollouts per `device_id`
  - Client-side boot health check + automatic rollback + telemetry-driven auto-halt
- **Modular Monolith API (`apps/api`)**: Rust + Axum + Tokio HTTP server exposing chess validation, PGN parsing, Chess.com proxy endpoints, and OTA manifest/telemetry endpoints.
- **Database (`migrations/0001_initial_schema.sql`)**: Supabase PostgreSQL schema with UUIDs, indexes, and Row Level Security.

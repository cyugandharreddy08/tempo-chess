<div align="center">

# ♟️ Tempo — AI-Powered Chess Platform

**Your chess journey. One platform. Learn. Play. Analyze. Improve.**

[![Android APK](https://img.shields.io/badge/Download-tempo--chess.apk-81B64C?style=for-the-badge&logo=android&logoColor=white)](https://github.com/cyugandharreddy08/tempo-chess/releases/tag/apk-latest)
[![Build Android APK](https://img.shields.io/github/actions/workflow/status/cyugandharreddy08/tempo-chess/android-apk.yml?branch=main&style=for-the-badge&label=Android%20Build)](https://github.com/cyugandharreddy08/tempo-chess/actions/workflows/android-apk.yml)
[![Rust](https://img.shields.io/badge/Backend-Rust%20%2B%20Axum-E58F2A?style=for-the-badge&logo=rust&logoColor=white)](./apps/api)
[![React Native](https://img.shields.io/badge/Mobile-Bare%20React%20Native-383532?style=for-the-badge&logo=react&logoColor=61DAFB)](./apps/mobile)

</div>

---

## Why Tempo?

Most chess apps split your training across disconnected tools. **Tempo** connects every game you play to a single persistent **Personal Chess Intelligence** profile:

> Play or import a game → Analyze with Stockfish-ready pipelines → Classify recurring mistakes → Generate targeted **Mistake-to-Puzzle** drills → Track improvement on your **Weakness Radar**.

### Core Capabilities

- **Home Dashboard & Daily Plan:** Personalized daily puzzle, active endgame/tactics lesson progress, recent game review, and training streaks.
- **Play Chess:** Interactive chessboard with legal move indicators, capture rings, theme switching (`Tempo Green`, `Classic Walnut`, `Midnight Slate`), AI & local 2-player modes.
- **AI Replay & Game Analysis:** Chess.com public profile & archive integration, PGN import & step-by-step replay, and AI coaching hooks.
- **Tactics & Opening Academy:** Adaptive drills and personalized exercises derived from your own game mistakes.
- **Attendo-Style Self-Hosted OTA Updates:** Signed Ed25519 manifests, `runtime_version` gating, deterministic per-device staged rollouts, and automatic rollback telemetry.

---

## Architecture

```mermaid
flowchart LR
    Mobile["Bare React Native App (apps/mobile)"] -->|REST / JSON| API["Rust + Axum API (apps/api)"]
    Mobile -->|Signed OTA Check| OTA["Attendo-Style OTA Service (crates/ota)"]
    API --> Core["Chess Core (crates/chess_core · shakmaty)"]
    API --> ChessCom["Chess.com PubAPI (crates/chesscom)"]
    API --> DB["Supabase PostgreSQL (migrations/)"]
```

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Mobile App** | Bare React Native 0.76 (TypeScript) | Android/iOS UI, 5-tab navigation, chessboard, OTA client |
| **Chess Core** | Rust + `shakmaty` + `pgn-reader` | Legal moves, FEN snapshots, UCI/SAN validation, PGN parsing |
| **Backend API** | Rust + Axum + Tokio | Modular monolith API, Chess.com proxy, OTA endpoints |
| **OTA Updates** | Rust (`ed25519-dalek`, `sha2`) | Signed manifests, staged rollouts, auto-halt & rollback |
| **Database** | Supabase PostgreSQL | Profiles, games, moves, mistakes, skill profiles, OTA releases |

---

## Repository Structure

```text
tempo-chess/
├── apps/
│   ├── api/                 # Rust + Axum modular monolith server
│   └── mobile/              # Bare React Native mobile app (Android + src/)
├── crates/
│   ├── chess_core/          # Chess rules, FEN, SAN/UCI, PGN parser
│   ├── chesscom/            # ChessProvider trait & Chess.com PubAPI client
│   └── ota/                 # Self-hosted Attendo-style OTA engine
├── migrations/              # Supabase PostgreSQL schema & RLS policies
├── docs/                    # Architecture documentation
└── .github/workflows/       # Automated Android APK release pipeline
```

---

## Download Android APK

Download the latest automated release build directly from GitHub Releases:

👉 **[Download `tempo-chess.apk`](https://github.com/cyugandharreddy08/tempo-chess/releases/download/apk-latest/tempo-chess.apk)**

---

## Quickstart

### 1. Run the Rust Backend & Tests

```bash
# Run all unit tests (chess_core, chesscom, ota)
cargo test --workspace

# Start the Axum API server on http://localhost:8080
cargo run -p chess_api
```

### 2. Run the Bare React Native Mobile App

```bash
cd apps/mobile
npm install
npm run typecheck
npm start
```

For Android:

```bash
npm run android
```

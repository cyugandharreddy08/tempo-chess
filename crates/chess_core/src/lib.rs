//! Core chess rules, legal move validation, FEN snapshots, and PGN parsing
//! powered by `shakmaty` and `pgn-reader`.

use pgn_reader::{BufferedReader, RawHeader, SanPlus, Skip, Visitor};
use serde::{Deserialize, Serialize};
use shakmaty::fen::Fen;
use shakmaty::san::San;
use shakmaty::uci::UciMove;
use shakmaty::{CastlingMode, Chess, Color, EnPassantMode, Position};
use std::collections::HashMap;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ChessError {
    #[error("invalid FEN string: {0}")]
    InvalidFen(String),
    #[error("invalid move '{0}': {1}")]
    InvalidMove(String, String),
    #[error("illegal move '{0}' in current position")]
    IllegalMove(String),
    #[error("PGN parse error: {0}")]
    PgnParse(String),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Side {
    White,
    Black,
}

impl From<Color> for Side {
    fn from(color: Color) -> Self {
        match color {
            Color::White => Side::White,
            Color::Black => Side::Black,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LegalMoveInfo {
    pub uci: String,
    pub san: String,
    pub from: String,
    pub to: String,
    pub is_capture: bool,
    pub is_check: bool,
    pub is_promotion: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BoardState {
    pub fen: String,
    pub turn: Side,
    pub is_check: bool,
    pub is_checkmate: bool,
    pub is_stalemate: bool,
    pub is_insufficient_material: bool,
    pub legal_moves: Vec<LegalMoveInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MoveOutcome {
    pub san: String,
    pub uci: String,
    pub fen_before: String,
    pub fen_after: String,
    pub state: BoardState,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MoveSnapshot {
    pub ply: usize,
    pub move_number: u32,
    pub turn: Side,
    pub san: String,
    pub uci: String,
    pub fen_before: String,
    pub fen_after: String,
    pub is_check: bool,
    pub is_checkmate: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedGame {
    pub headers: HashMap<String, String>,
    pub starting_fen: String,
    pub moves: Vec<MoveSnapshot>,
    pub final_fen: String,
}

/// Parse a FEN string into a `Chess` position, defaulting to the standard starting position
/// if `fen` is `None` or `"startpos"`.
pub fn parse_position(fen: Option<&str>) -> Result<Chess, ChessError> {
    match fen {
        None | Some("startpos") | Some("") => Ok(Chess::default()),
        Some(raw) => {
            let parsed: Fen = raw
                .parse()
                .map_err(|e| ChessError::InvalidFen(format!("{e}")))?;
            parsed
                .into_position(CastlingMode::Standard)
                .map_err(|e| ChessError::InvalidFen(format!("{e}")))
        }
    }
}

/// Inspect a position and return its state and all legal moves.
pub fn inspect_position(pos: &Chess) -> BoardState {
    let fen = Fen::from_position(pos.clone(), EnPassantMode::Legal).to_string();
    let legal_moves = pos
        .legal_moves()
        .into_iter()
        .map(|mv| {
            let uci = mv.to_uci(CastlingMode::Standard).to_string();
            let san = shakmaty::san::SanPlus::from_move(pos.clone(), &mv).to_string();
            let from = mv
                .from()
                .map(|sq| sq.to_string())
                .unwrap_or_default();
            let to = mv.to().to_string();
            let is_capture = mv.is_capture();
            let is_promotion = mv.promotion().is_some();

            let mut next = pos.clone();
            next.play_unchecked(&mv);
            let is_check = next.is_check();

            LegalMoveInfo {
                uci,
                san,
                from,
                to,
                is_capture,
                is_check,
                is_promotion,
            }
        })
        .collect();

    BoardState {
        fen,
        turn: pos.turn().into(),
        is_check: pos.is_check(),
        is_checkmate: pos.is_checkmate(),
        is_stalemate: pos.is_stalemate(),
        is_insufficient_material: pos.is_insufficient_material(),
        legal_moves,
    }
}

/// Validate and apply a move specified in either UCI (e.g. `e2e4`, `e7e8q`) or SAN (e.g. `Nf3`, `O-O`).
pub fn apply_move(fen: Option<&str>, move_str: &str) -> Result<MoveOutcome, ChessError> {
    let pos = parse_position(fen)?;
    let fen_before = Fen::from_position(pos.clone(), EnPassantMode::Legal).to_string();
    let trimmed = move_str.trim();

    let mv = if let Ok(uci) = trimmed.parse::<UciMove>() {
        uci.to_move(&pos)
            .map_err(|_| ChessError::IllegalMove(trimmed.to_string()))?
    } else {
        let san: San = trimmed
            .parse()
            .map_err(|e| ChessError::InvalidMove(trimmed.to_string(), format!("{e}")))?;
        san.to_move(&pos)
            .map_err(|_| ChessError::IllegalMove(trimmed.to_string()))?
    };

    let uci = mv.to_uci(CastlingMode::Standard).to_string();
    let san = shakmaty::san::SanPlus::from_move(pos.clone(), &mv).to_string();

    let mut next_pos = pos;
    next_pos.play_unchecked(&mv);

    let state = inspect_position(&next_pos);
    let fen_after = state.fen.clone();

    Ok(MoveOutcome {
        san,
        uci,
        fen_before,
        fen_after,
        state,
    })
}

struct GameVisitor {
    headers: HashMap<String, String>,
    pos: Chess,
    starting_fen: String,
    moves: Vec<MoveSnapshot>,
    error: Option<String>,
}

impl GameVisitor {
    fn new() -> Self {
        let pos = Chess::default();
        let starting_fen = Fen::from_position(pos.clone(), EnPassantMode::Legal).to_string();
        Self {
            headers: HashMap::new(),
            pos,
            starting_fen,
            moves: Vec::new(),
            error: None,
        }
    }
}

impl Visitor for GameVisitor {
    type Result = Result<ParsedGame, ChessError>;

    fn header(&mut self, key: &[u8], value: RawHeader<'_>) {
        let k = String::from_utf8_lossy(key).to_string();
        let v = String::from_utf8_lossy(value.as_bytes()).to_string();
        if k == "FEN" {
            if let Ok(parsed_pos) = parse_position(Some(&v)) {
                self.pos = parsed_pos;
                self.starting_fen = v.clone();
            }
        }
        self.headers.insert(k, v);
    }

    fn san(&mut self, san_plus: SanPlus) {
        if self.error.is_some() {
            return;
        }
        let fen_before = Fen::from_position(self.pos.clone(), EnPassantMode::Legal).to_string();
        let turn: Side = self.pos.turn().into();
        let move_number = self.pos.fullmoves().get();

        match san_plus.san.to_move(&self.pos) {
            Ok(mv) => {
                let uci = mv.to_uci(CastlingMode::Standard).to_string();
                let san = shakmaty::san::SanPlus::from_move(self.pos.clone(), &mv).to_string();
                self.pos.play_unchecked(&mv);
                let fen_after =
                    Fen::from_position(self.pos.clone(), EnPassantMode::Legal).to_string();
                let ply = self.moves.len() + 1;
                self.moves.push(MoveSnapshot {
                    ply,
                    move_number,
                    turn,
                    san,
                    uci,
                    fen_before,
                    fen_after,
                    is_check: self.pos.is_check(),
                    is_checkmate: self.pos.is_checkmate(),
                });
            }
            Err(e) => {
                self.error = Some(format!("illegal SAN '{san_plus}': {e}"));
            }
        }
    }

    fn begin_variation(&mut self) -> Skip {
        // Skip nested variations for main-line reconstruction; variations can be added in Phase 3.
        Skip(true)
    }

    fn end_game(&mut self) -> Self::Result {
        if let Some(err) = self.error.take() {
            return Err(ChessError::PgnParse(err));
        }
        let final_fen = Fen::from_position(self.pos.clone(), EnPassantMode::Legal).to_string();
        Ok(ParsedGame {
            headers: std::mem::take(&mut self.headers),
            starting_fen: self.starting_fen.clone(),
            moves: std::mem::take(&mut self.moves),
            final_fen,
        })
    }
}

/// Parse the first game in a PGN string into headers and move-by-move FEN snapshots.
pub fn parse_pgn(pgn: &str) -> Result<ParsedGame, ChessError> {
    let mut reader = BufferedReader::new_cursor(pgn);
    let mut visitor = GameVisitor::new();
    match reader.read_game(&mut visitor) {
        Ok(Some(res)) => res,
        Ok(None) => Err(ChessError::PgnParse("empty PGN input".to_string())),
        Err(e) => Err(ChessError::PgnParse(format!("{e}"))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn starting_position_has_20_legal_moves() {
        let pos = parse_position(None).expect("startpos");
        let state = inspect_position(&pos);
        assert_eq!(state.legal_moves.len(), 20);
        assert_eq!(state.turn, Side::White);
        assert!(!state.is_check);
        assert!(!state.is_checkmate);
    }

    #[test]
    fn fools_mate_detects_checkmate() {
        let pgn = r#"
[Event "Fool's Mate"]
[White "A"]
[Black "B"]
[Result "0-1"]

1. f3 e5 2. g4 Qh4# 0-1
"#;
        let game = parse_pgn(pgn).expect("valid pgn");
        assert_eq!(game.moves.len(), 4);
        assert!(game.moves[3].is_checkmate);
        assert!(game.moves[3].is_check);
        assert_eq!(game.headers.get("Event").map(String::as_str), Some("Fool's Mate"));
    }

    #[test]
    fn en_passant_and_castling_are_legal() {
        // Position where white can castle kingside
        let fen = "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";
        let outcome = apply_move(Some(fen), "O-O").expect("kingside castling");
        assert_eq!(outcome.uci, "e1g1");

        // En passant test
        let ep_fen = "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";
        let ep_outcome = apply_move(Some(ep_fen), "e5d6").expect("en passant");
        assert_eq!(ep_outcome.san, "exd6");
    }

    #[test]
    fn promotion_move_works() {
        let fen = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
        let outcome = apply_move(Some(fen), "a7a8q").expect("queen promotion");
        assert_eq!(outcome.san, "a8=Q+");
        assert!(outcome.state.is_check);
    }

    #[test]
    fn illegal_move_returns_error() {
        let err = apply_move(None, "e2e5").unwrap_err();
        assert!(matches!(err, ChessError::IllegalMove(_)));
    }
}

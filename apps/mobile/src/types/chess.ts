export type Side = 'white' | 'black';

export interface LegalMoveInfo {
  uci: string;
  san: string;
  from: string;
  to: string;
  is_capture: boolean;
  is_check: boolean;
  is_promotion: boolean;
}

export interface BoardState {
  fen: string;
  turn: Side;
  is_check: boolean;
  is_checkmate: boolean;
  is_stalemate: boolean;
  is_insufficient_material: boolean;
  legal_moves: LegalMoveInfo[];
}

export interface MoveOutcome {
  san: string;
  uci: string;
  fen_before: string;
  fen_after: string;
  state: BoardState;
}

export interface MoveSnapshot {
  ply: number;
  move_number: number;
  turn: Side;
  san: string;
  uci: string;
  fen_before: string;
  fen_after: string;
  is_check: boolean;
  is_checkmate: boolean;
}

export interface ParsedGame {
  headers: Record<string, string>;
  starting_fen: string;
  moves: MoveSnapshot[];
  final_fen: string;
}

export interface ChessComProfile {
  username: string;
  player_id?: number;
  title?: string;
  avatar?: string;
  followers?: number;
}

export interface SkillProfile {
  playingLevel: 'Beginner' | 'Intermediate' | 'Advanced' | 'Competitive';
  gamesAnalyzed: number;
  tacticalAwareness: number;
  openingKnowledge: number;
  endgame: number;
  kingSafety: number;
  calculation: number;
  suggestedPriority: string;
}

export type OtaPlatform = 'ios' | 'android';
export type OtaChannel = 'production' | 'staging' | 'beta';

export interface OtaManifestPayload {
  release_id: string;
  channel: OtaChannel;
  platform: OtaPlatform;
  runtime_version: string;
  bundle_version: string;
  bundle_url: string;
  sha256_hex: string;
  size_bytes: number;
  is_mandatory: boolean;
  is_rollback: boolean;
  release_notes: string;
  issued_at: string;
}

export interface OtaManifestResponse {
  update_available: boolean;
  manifest?: OtaManifestPayload;
  signature_hex?: string;
}

import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { LegalMoveInfo, MoveSnapshot, ParsedGame, Side } from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const CENTER_BONUS: Record<string, number> = {
  d4: 28,
  e4: 28,
  d5: 28,
  e5: 28,
  c3: 14,
  d3: 16,
  e3: 16,
  f3: 14,
  c6: 14,
  d6: 16,
  e6: 16,
  f6: 14,
  c4: 18,
  f4: 18,
  c5: 18,
  f5: 18,
};

export type AiDifficulty = 'casual' | 'club' | 'master';

export interface LocalPositionInfo {
  fen: string;
  turn: Side;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  kingInCheckSquare: string | null;
  legalMoves: LegalMoveInfo[];
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  materialAdvantage: number; // positive = white ahead
}

export function inspectLocalPosition(fen?: string): LocalPositionInfo {
  const game = new Chess(fen);
  const verboseMoves = game.moves({ verbose: true });

  const legalMoves: LegalMoveInfo[] = verboseMoves.map((m) => ({
    uci: `${m.from}${m.to}${m.promotion ?? ''}`,
    san: m.san,
    from: m.from,
    to: m.to,
    is_capture: m.isCapture(),
    is_check: m.san.includes('+') || m.san.includes('#'),
    is_promotion: Boolean(m.promotion),
  }));

  const turn: Side = game.turn() === 'w' ? 'white' : 'black';
  const isCheck = game.inCheck();

  let kingInCheckSquare: string | null = null;
  if (isCheck) {
    const board = game.board();
    const targetColor = game.turn();
    for (let r = 0; r < 8; r += 1) {
      const row = board[r];
      if (!row) continue;
      for (let f = 0; f < 8; f += 1) {
        const cell = row[f];
        if (cell && cell.type === 'k' && cell.color === targetColor) {
          kingInCheckSquare = cell.square;
        }
      }
    }
  }

  // Compute remaining material & captured pieces relative to standard starting set
  const startCounts: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const whiteCounts: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const blackCounts: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };

  for (const row of game.board()) {
    for (const cell of row) {
      if (!cell) continue;
      if (cell.color === 'w') {
        whiteCounts[cell.type] += 1;
      } else {
        blackCounts[cell.type] += 1;
      }
    }
  }

  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];
  let materialAdvantage = 0;

  (['q', 'r', 'b', 'n', 'p'] as PieceSymbol[]).forEach((pt) => {
    const missingBlack = Math.max(0, startCounts[pt] - blackCounts[pt]);
    const missingWhite = Math.max(0, startCounts[pt] - whiteCounts[pt]);
    for (let i = 0; i < missingBlack; i += 1) capturedByWhite.push(pt);
    for (let i = 0; i < missingWhite; i += 1) capturedByBlack.push(pt);
    materialAdvantage += (whiteCounts[pt] - blackCounts[pt]) * Math.round(PIECE_VALUES[pt] / 100);
  });

  return {
    fen: game.fen(),
    turn,
    isCheck,
    isCheckmate: game.isCheckmate(),
    isStalemate: game.isStalemate(),
    isDraw: game.isDraw(),
    kingInCheckSquare,
    legalMoves,
    capturedByWhite,
    capturedByBlack,
    materialAdvantage,
  };
}

export function applyLocalMove(
  fen: string,
  uciOrSan: string
): { san: string; uci: string; from: string; to: string; position: LocalPositionInfo } {
  const game = new Chess(fen);
  let moved: Move | null = null;

  if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uciOrSan)) {
    const from = uciOrSan.slice(0, 2) as Square;
    const to = uciOrSan.slice(2, 4) as Square;
    const promotion = uciOrSan.length === 5 ? (uciOrSan[4] as PieceSymbol) : undefined;
    moved = game.move({ from, to, promotion });
  } else {
    moved = game.move(uciOrSan);
  }

  if (!moved) {
    throw new Error(`Illegal move: ${uciOrSan}`);
  }

  const uci = `${moved.from}${moved.to}${moved.promotion ?? ''}`;
  return {
    san: moved.san,
    uci,
    from: moved.from,
    to: moved.to,
    position: inspectLocalPosition(game.fen()),
  };
}

function evaluateBoard(game: Chess): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? -99999 : 99999;
  }
  if (game.isDraw()) {
    return 0;
  }

  let score = 0;
  for (const row of game.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const base = PIECE_VALUES[cell.type];
      const posBonus = cell.type !== 'k' ? (CENTER_BONUS[cell.square] ?? 0) : 0;
      const total = base + posBonus;
      score += cell.color === 'w' ? total : -total;
    }
  }
  return score;
}

function minimax(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  if (depth === 0 || game.isGameOver()) {
    return evaluateBoard(game);
  }

  const moves = game.moves({ verbose: true });
  moves.sort((a, b) => Number(b.isCapture()) - Number(a.isCapture()));

  if (maximizingWhite) {
    let maxEval = -Infinity;
    for (const mv of moves) {
      game.move(mv);
      const val = minimax(game, depth - 1, alpha, beta, false);
      game.undo();
      if (val > maxEval) maxEval = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return maxEval;
  }

  let minEval = Infinity;
  for (const mv of moves) {
    game.move(mv);
    const val = minimax(game, depth - 1, alpha, beta, true);
    game.undo();
    if (val < minEval) minEval = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return minEval;
}

export function pickAiMove(fen: string, difficulty: AiDifficulty): string | null {
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (difficulty === 'casual' && Math.random() < 0.35) {
    const randomMv = moves[Math.floor(Math.random() * moves.length)];
    return randomMv ? `${randomMv.from}${randomMv.to}${randomMv.promotion ?? ''}` : null;
  }

  const depth = difficulty === 'master' ? 2 : 1;
  const maximizingWhite = game.turn() === 'w';
  let bestMove = moves[0]!;
  let bestScore = maximizingWhite ? -Infinity : Infinity;

  moves.sort((a, b) => Number(b.isCapture()) - Number(a.isCapture()));

  for (const mv of moves) {
    game.move(mv);
    const score = minimax(game, depth, -Infinity, Infinity, !maximizingWhite);
    game.undo();
    if (maximizingWhite ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = mv;
    }
  }

  return `${bestMove.from}${bestMove.to}${bestMove.promotion ?? ''}`;
}

export function parsePgnLocal(pgn: string): ParsedGame {
  const game = new Chess();
  game.loadPgn(pgn);
  const headers = game.header();
  const history = game.history({ verbose: true });

  const replay = new Chess();
  const starting_fen = replay.fen();
  const moves: MoveSnapshot[] = [];

  history.forEach((mv, idx) => {
    const fen_before = replay.fen();
    const turn: Side = replay.turn() === 'w' ? 'white' : 'black';
    const move_number = Math.floor(idx / 2) + 1;
    replay.move(mv);
    moves.push({
      ply: idx + 1,
      move_number,
      turn,
      san: mv.san,
      uci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
      fen_before,
      fen_after: replay.fen(),
      is_check: replay.inCheck(),
      is_checkmate: replay.isCheckmate(),
    });
  });

  const cleanHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (typeof v === 'string') {
      cleanHeaders[k] = v;
    }
  }

  return {
    headers: cleanHeaders,
    starting_fen,
    moves,
    final_fen: replay.fen(),
  };
}

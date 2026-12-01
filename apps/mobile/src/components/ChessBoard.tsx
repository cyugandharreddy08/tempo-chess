import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BOARD_THEMES, type BoardThemeName, COLORS, RADIUS } from '../theme/tokens';
import type { LegalMoveInfo } from '../types/chess';

const PIECE_GLYPHS: Record<string, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
  P: '♙',
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

interface ChessBoardProps {
  fen: string;
  legalMoves?: LegalMoveInfo[];
  lastMove?: { from: string; to: string } | null;
  theme?: BoardThemeName;
  flipped?: boolean;
  interactive?: boolean;
  onMove?: (uci: string) => void;
}

function parseFenBoard(fen: string): (string | null)[][] {
  const placement = fen.split(' ')[0] ?? '8/8/8/8/8/8/8/8';
  const rows = placement.split('/');
  return rows.map((row) => {
    const squares: (string | null)[] = [];
    for (const ch of row) {
      const emptyCount = Number(ch);
      if (Number.isInteger(emptyCount) && emptyCount > 0) {
        for (let i = 0; i < emptyCount; i += 1) {
          squares.push(null);
        }
      } else {
        squares.push(ch);
      }
    }
    while (squares.length < 8) {
      squares.push(null);
    }
    return squares.slice(0, 8);
  });
}

export function ChessBoard({
  fen,
  legalMoves = [],
  lastMove = null,
  theme = 'tournament',
  flipped = false,
  interactive = true,
  onMove,
}: ChessBoardProps) {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 28, 420);
  const squareSize = boardSize / 8;
  const palette = BOARD_THEMES[theme];

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const matrix = useMemo(() => parseFenBoard(fen), [fen]);

  const targetsByFrom = useMemo(() => {
    const map = new Map<string, LegalMoveInfo[]>();
    for (const mv of legalMoves) {
      const existing = map.get(mv.from) ?? [];
      existing.push(mv);
      map.set(mv.from, existing);
    }
    return map;
  }, [legalMoves]);

  const legalTargetsForSelected = useMemo(() => {
    if (!selectedSquare) {
      return new Map<string, LegalMoveInfo>();
    }
    const moves = targetsByFrom.get(selectedSquare) ?? [];
    const map = new Map<string, LegalMoveInfo>();
    for (const mv of moves) {
      // Prefer queen promotion if multiple promotion targets share the same destination
      if (!map.has(mv.to) || mv.uci.endsWith('q')) {
        map.set(mv.to, mv);
      }
    }
    return map;
  }, [selectedSquare, targetsByFrom]);

  const handleSquarePress = (square: string, piece: string | null) => {
    if (!interactive || !onMove) {
      return;
    }

    const matchingMove = legalTargetsForSelected.get(square);
    if (matchingMove) {
      setSelectedSquare(null);
      onMove(matchingMove.uci);
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }

    if (piece && targetsByFrom.has(square)) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const rankIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const fileIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <View
      style={[
        styles.boardFrame,
        { width: boardSize, height: boardSize },
      ]}
      accessibilityLabel="Chessboard"
    >
      {rankIndices.map((rIdx) => (
        <View key={rIdx} style={styles.row}>
          {fileIndices.map((fIdx) => {
            const rankNumber = 8 - rIdx;
            const fileChar = FILES[fIdx] ?? 'a';
            const squareName = `${fileChar}${rankNumber}`;
            const isLight = (rIdx + fIdx) % 2 === 0;
            const piece = matrix[rIdx]?.[fIdx] ?? null;
            const isSelected = selectedSquare === squareName;
            const isLastMove =
              lastMove?.from === squareName || lastMove?.to === squareName;
            const legalTarget = legalTargetsForSelected.get(squareName);

            const isWhitePiece = piece !== null && piece === piece.toUpperCase();

            return (
              <Pressable
                key={squareName}
                onPress={() => handleSquarePress(squareName, piece)}
                accessibilityLabel={`Square ${squareName}${piece ? `, piece ${piece}` : ''}`}
                style={[
                  styles.square,
                  {
                    width: squareSize,
                    height: squareSize,
                    backgroundColor: isLight ? palette.light : palette.dark,
                  },
                ]}
              >
                {(isSelected || isLastMove) && (
                  <View
                    style={[
                      StyleSheet.absoluteFillObject,
                      { backgroundColor: palette.highlight },
                    ]}
                  />
                )}

                {piece && (
                  <Text
                    style={[
                      styles.piece,
                      {
                        fontSize: squareSize * 0.72,
                        color: isWhitePiece ? '#FFFFFF' : '#111827',
                        textShadowColor: isWhitePiece
                          ? 'rgba(0,0,0,0.45)'
                          : 'rgba(255,255,255,0.2)',
                      },
                    ]}
                  >
                    {PIECE_GLYPHS[piece] ?? piece}
                  </Text>
                )}

                {legalTarget && !legalTarget.is_capture && (
                  <View
                    style={[
                      styles.legalDot,
                      {
                        width: squareSize * 0.28,
                        height: squareSize * 0.28,
                        borderRadius: squareSize * 0.14,
                        backgroundColor: palette.legalDot,
                      },
                    ]}
                  />
                )}

                {legalTarget && legalTarget.is_capture && (
                  <View
                    style={[
                      styles.captureRing,
                      {
                        width: squareSize * 0.86,
                        height: squareSize * 0.86,
                        borderRadius: squareSize * 0.43,
                        borderColor: palette.legalDot,
                      },
                    ]}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  boardFrame: {
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.border,
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
  },
  square: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  piece: {
    fontWeight: '600',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  legalDot: {
    position: 'absolute',
  },
  captureRing: {
    position: 'absolute',
    borderWidth: 3,
  },
});

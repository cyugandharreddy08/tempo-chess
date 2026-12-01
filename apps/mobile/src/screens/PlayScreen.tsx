import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChessBoard } from '../components/ChessBoard';
import { chessApi } from '../services/api';
import { type BoardThemeName, COLORS, RADIUS, SPACING } from '../theme/tokens';
import type { BoardState } from '../types/chess';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface PlayScreenProps {
  boardTheme: BoardThemeName;
}

export function PlayScreen({ boardTheme }: PlayScreenProps) {
  const [boardState, setBoardState] = useState<BoardState>({
    fen: START_FEN,
    turn: 'white',
    is_check: false,
    is_checkmate: false,
    is_stalemate: false,
    is_insufficient_material: false,
    legal_moves: [],
  });
  const [moves, setMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [mode, setMode] = useState<'ai' | 'local'>('ai');
  const [statusNote, setStatusNote] = useState('Connect Rust API on :8080 for full move validation.');

  const loadPosition = useCallback(async (fen?: string) => {
    try {
      const state = await chessApi.inspectPosition(fen);
      setBoardState(state);
      setStatusNote(
        state.is_checkmate
          ? 'Checkmate!'
          : state.is_check
            ? `${state.turn === 'white' ? 'White' : 'Black'} is in check`
            : `${state.turn === 'white' ? 'White' : 'Black'} to move`
      );
    } catch {
      setStatusNote('Offline preview mode — start `cargo run -p chess_api` for live Rust rules.');
    }
  }, []);

  useEffect(() => {
    void loadPosition();
  }, [loadPosition]);

  const handleMove = async (uci: string) => {
    try {
      const outcome = await chessApi.applyMove(boardState.fen, uci);
      setBoardState(outcome.state);
      setMoves((prev) => [...prev, outcome.san]);
      setLastMove({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
      setStatusNote(
        outcome.state.is_checkmate
          ? `Checkmate! ${outcome.san}`
          : outcome.state.is_check
            ? `Check! ${outcome.san}`
            : `Played ${outcome.san}`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Move failed';
      setStatusNote(msg);
    }
  };

  const handleReset = () => {
    setMoves([]);
    setLastMove(null);
    void loadPosition();
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.modeRow}>
        <Pressable
          style={[styles.modeBtn, mode === 'ai' && styles.modeBtnActive]}
          onPress={() => setMode('ai')}
        >
          <Text style={[styles.modeText, mode === 'ai' && styles.modeTextActive]}>
            Play vs AI
          </Text>
        </Pressable>
        <Pressable
          style={[styles.modeBtn, mode === 'local' && styles.modeBtnActive]}
          onPress={() => setMode('local')}
        >
          <Text style={[styles.modeText, mode === 'local' && styles.modeTextActive]}>
            Local 2-Player
          </Text>
        </Pressable>
      </View>

      <ChessBoard
        fen={boardState.fen}
        legalMoves={boardState.legal_moves}
        lastMove={lastMove}
        theme={boardTheme}
        flipped={flipped}
        onMove={handleMove}
      />

      <View style={styles.statusCard}>
        <Text style={styles.statusText}>{statusNote}</Text>
        <View style={styles.actions}>
          <Pressable style={styles.actionBtn} onPress={() => setFlipped((f) => !f)}>
            <Text style={styles.actionText}>Flip Board</Text>
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={handleReset}>
            <Text style={styles.actionText}>New Game</Text>
          </Pressable>
        </View>
      </View>

      {moves.length > 0 && (
        <View style={styles.movesCard}>
          <Text style={styles.movesTitle}>Moves</Text>
          <Text style={styles.movesList}>{moves.join('  ')}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: SPACING.md,
    gap: SPACING.md,
  },
  modeRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: COLORS.primaryMuted,
    borderColor: COLORS.primary,
  },
  modeText: {
    color: COLORS.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
  modeTextActive: {
    color: COLORS.primary,
  },
  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  statusText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  actionText: {
    color: COLORS.textPrimary,
    fontWeight: '600',
    fontSize: 13,
  },
  movesCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 6,
  },
  movesTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  movesList: {
    color: COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
});

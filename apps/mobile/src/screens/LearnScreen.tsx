import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChessBoard } from '../components/ChessBoard';
import { applyLocalMove, inspectLocalPosition } from '../engine/localChess';
import { type BoardThemeName, COLORS, RADIUS, SPACING } from '../theme/tokens';

interface PuzzleItem {
  id: string;
  title: string;
  theme: string;
  rating: number;
  fen: string;
  solutionUci: string;
  hint: string;
}

const PUZZLES: PuzzleItem[] = [
  {
    id: 'p1',
    title: 'Scholar’s Mate Threat',
    theme: 'Checkmate in 1',
    rating: 1120,
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solutionUci: 'h5f7',
    hint: 'Your queen and bishop both target the f7 pawn.',
  },
  {
    id: 'p2',
    title: 'Royal Knight Fork',
    theme: 'Knight Fork',
    rating: 1450,
    fen: '3q1rk1/4nppp/8/4N3/8/8/5PPP/3Q2K1 w - - 0 1',
    solutionUci: 'e5f7',
    hint: 'Check where the knight can fork the rook and queen—or jump into f7.',
  },
  {
    id: 'p3',
    title: 'Back-Rank Checkmate',
    theme: 'Back-Rank Mate',
    rating: 1280,
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solutionUci: 'd1d8',
    hint: 'Black’s king has no luft on the 8th rank.',
  },
];

interface LearnScreenProps {
  boardTheme: BoardThemeName;
}

export function LearnScreen({ boardTheme }: LearnScreenProps) {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = PUZZLES[puzzleIdx] ?? PUZZLES[0]!;

  const [fen, setFen] = useState(puzzle.fen);
  const [status, setStatus] = useState<'solving' | 'correct' | 'wrong'>('solving');
  const [showHint, setShowHint] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const posInfo = useMemo(() => inspectLocalPosition(fen), [fen]);

  const loadPuzzle = (nextIdx: number) => {
    const target = PUZZLES[nextIdx] ?? PUZZLES[0]!;
    setPuzzleIdx(nextIdx);
    setFen(target.fen);
    setStatus('solving');
    setShowHint(false);
    setLastMove(null);
  };

  const handlePuzzleMove = (uci: string) => {
    if (status === 'correct') return;
    if (uci === puzzle.solutionUci) {
      const outcome = applyLocalMove(fen, uci);
      setFen(outcome.position.fen);
      setLastMove({ from: outcome.from, to: outcome.to });
      setStatus('correct');
    } else {
      setStatus('wrong');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.eyebrow}>MISTAKE-TO-PUZZLE</Text>
          <Text style={styles.title}>{puzzle.title}</Text>
        </View>
        <View style={styles.ratingBadge}>
          <Text style={styles.ratingText}>{puzzle.rating}</Text>
        </View>
      </View>

      <ChessBoard
        fen={fen}
        legalMoves={status === 'correct' ? [] : posInfo.legalMoves}
        lastMove={lastMove}
        kingInCheckSquare={posInfo.kingInCheckSquare}
        theme={boardTheme}
        interactive={status !== 'correct'}
        onMove={handlePuzzleMove}
      />

      <View
        style={[
          styles.feedbackCard,
          status === 'correct' && styles.feedbackCorrect,
          status === 'wrong' && styles.feedbackWrong,
        ]}
      >
        <Text style={styles.feedbackTitle}>
          {status === 'correct'
            ? 'Correct! Brilliant find.'
            : status === 'wrong'
              ? 'Not the best move — try again!'
              : `${posInfo.turn === 'white' ? 'White' : 'Black'} to move · ${puzzle.theme}`}
        </Text>
        {showHint && <Text style={styles.hintText}>{puzzle.hint}</Text>}

        <View style={styles.actionsRow}>
          {status !== 'correct' ? (
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => setShowHint((h) => !h)}
            >
              <Text style={styles.secondaryText}>{showHint ? 'Hide Hint' : 'Hint'}</Text>
            </Pressable>
          ) : (
            <Pressable
              style={styles.primaryBtn}
              onPress={() => loadPuzzle((puzzleIdx + 1) % PUZZLES.length)}
            >
              <Text style={styles.primaryText}>Next Puzzle</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => loadPuzzle(puzzleIdx)}
          >
            <Text style={styles.secondaryText}>Retry</Text>
          </Pressable>
        </View>
      </View>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  ratingBadge: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  ratingText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  feedbackCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  feedbackCorrect: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(129, 182, 76, 0.14)',
  },
  feedbackWrong: {
    borderColor: COLORS.danger,
    backgroundColor: 'rgba(255, 137, 125, 0.12)',
  },
  feedbackTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  hintText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderBottomWidth: 3,
    borderBottomColor: COLORS.primaryContainer,
    paddingVertical: 11,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  primaryText: {
    color: COLORS.onPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: 11,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  secondaryText: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
});

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChessBoard } from '../components/ChessBoard';
import { type BoardThemeName, COLORS, RADIUS, SPACING } from '../theme/tokens';

const MISTAKE_PUZZLE_FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';

interface LearnScreenProps {
  boardTheme: BoardThemeName;
}

export function LearnScreen({ boardTheme }: LearnScreenProps) {
  const [hintShown, setHintShown] = useState(false);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>MISTAKE-TO-PUZZLE</Text>
        <Text style={styles.title}>Personalized Tactical Drill</Text>
        <Text style={styles.subtitle}>
          Generated from your repeated missed f7 tactical opportunities.
        </Text>
      </View>

      <ChessBoard fen={MISTAKE_PUZZLE_FEN} theme={boardTheme} interactive={false} />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>White to play and win</Text>
        <Text style={styles.cardText}>
          {hintShown
            ? 'Hint: Both the queen on h5 and bishop on c4 target the f7 pawn.'
            : 'Look for a forcing checkmate threat against the undefended f7 square.'}
        </Text>
        <Pressable style={styles.btn} onPress={() => setHintShown((h) => !h)}>
          <Text style={styles.btnText}>{hintShown ? 'Hide Hint' : 'Ask AI Coach for a Hint'}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Adaptive Learning Path</Text>
        <Text style={styles.pathItem}>1. Endgame Fundamentals (Priority)</Text>
        <Text style={styles.pathItem}>2. King Safety & Castling Timing</Text>
        <Text style={styles.pathItem}>3. Opening Academy: Italian & Ruy Lopez</Text>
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
  header: {
    gap: 4,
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
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  cardText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  btn: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: RADIUS.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  pathItem: {
    color: COLORS.textSecondary,
    fontSize: 13,
    paddingVertical: 2,
  },
});

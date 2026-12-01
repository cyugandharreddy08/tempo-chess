import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChessBoard } from '../components/ChessBoard';
import { inspectLocalPosition, parsePgnLocal } from '../engine/localChess';
import { type BoardThemeName, COLORS, RADIUS, SPACING } from '../theme/tokens';
import type { ParsedGame } from '../types/chess';

const SAMPLE_PGN = `[Event "Rapid Training Game"]
[White "You (1420)"]
[Black "Mikhail_92 (1438)"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 1-0`;

interface AnalyzeScreenProps {
  boardTheme: BoardThemeName;
}

export function AnalyzeScreen({ boardTheme }: AnalyzeScreenProps) {
  const [pgnInput, setPgnInput] = useState(SAMPLE_PGN);
  const [parsedGame, setParsedGame] = useState<ParsedGame>(() => parsePgnLocal(SAMPLE_PGN));
  const [plyIndex, setPlyIndex] = useState(() => parsePgnLocal(SAMPLE_PGN).moves.length);
  const [statusMessage, setStatusMessage] = useState(
    'Tap any move pill or use the arrows to step through the game.'
  );

  const currentMove =
    plyIndex > 0 ? parsedGame.moves[plyIndex - 1] : undefined;
  const currentFen = currentMove
    ? currentMove.fen_after
    : parsedGame.starting_fen;

  const posInfo = useMemo(() => inspectLocalPosition(currentFen), [currentFen]);

  // Simple material-based eval bar percentage for visual feedback
  const whiteEvalPct = Math.max(
    12,
    Math.min(88, 50 + posInfo.materialAdvantage * 6)
  );

  const handleParsePgn = () => {
    try {
      const game = parsePgnLocal(pgnInput);
      setParsedGame(game);
      setPlyIndex(game.moves.length);
      setStatusMessage(`Loaded ${game.moves.length} plies cleanly.`);
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Invalid PGN');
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
          <Text style={styles.title}>AI Replay</Text>
          <Text style={styles.subtitle}>
            {parsedGame.headers.White ?? 'White'} vs. {parsedGame.headers.Black ?? 'Black'}
          </Text>
        </View>
        <View style={styles.evalPill}>
          <Text style={styles.evalText}>
            {posInfo.materialAdvantage >= 0
              ? `+${posInfo.materialAdvantage}.0`
              : `${posInfo.materialAdvantage}.0`}
          </Text>
        </View>
      </View>

      {/* Eval Bar + Board */}
      <View style={styles.boardRow}>
        <View style={styles.evalBar}>
          <View style={[styles.evalWhite, { height: `${whiteEvalPct}%` }]} />
        </View>
        <View style={styles.boardWrap}>
          <ChessBoard
            fen={currentFen}
            theme={boardTheme}
            interactive={false}
            lastMove={
              currentMove
                ? {
                    from: currentMove.uci.slice(0, 2),
                    to: currentMove.uci.slice(2, 4),
                  }
                : null
            }
            kingInCheckSquare={posInfo.kingInCheckSquare}
          />
        </View>
      </View>

      {/* Move Scrubber */}
      <View style={styles.scrubber}>
        <Pressable style={styles.navBtn} onPress={() => setPlyIndex(0)}>
          <Text style={styles.navBtnText}>|&lt;</Text>
        </Pressable>
        <Pressable
          style={styles.navBtn}
          onPress={() => setPlyIndex((p) => Math.max(0, p - 1))}
        >
          <Text style={styles.navBtnText}>&lt;</Text>
        </Pressable>
        <Text style={styles.plyLabel}>
          {currentMove
            ? `${currentMove.move_number}${currentMove.turn === 'white' ? '.' : '...'} ${currentMove.san}`
            : 'Start'}
        </Text>
        <Pressable
          style={styles.navBtn}
          onPress={() =>
            setPlyIndex((p) => Math.min(parsedGame.moves.length, p + 1))
          }
        >
          <Text style={styles.navBtnText}>&gt;</Text>
        </Pressable>
        <Pressable
          style={styles.navBtn}
          onPress={() => setPlyIndex(parsedGame.moves.length)}
        >
          <Text style={styles.navBtnText}>&gt;|</Text>
        </Pressable>
      </View>

      {/* Clickable Move List */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.movesBar}
        contentContainerStyle={styles.movesBarContent}
      >
        {parsedGame.moves.map((mv, idx) => {
          const active = idx + 1 === plyIndex;
          return (
            <Pressable
              key={mv.ply}
              style={[styles.movePill, active && styles.movePillActive]}
              onPress={() => setPlyIndex(idx + 1)}
            >
              <Text style={[styles.movePillText, active && styles.movePillTextActive]}>
                {mv.turn === 'white' ? `${mv.move_number}. ` : ''}
                {mv.san}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* PGN Import */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Import PGN</Text>
        <Text style={styles.coachText}>{statusMessage}</Text>
        <TextInput
          style={styles.pgnInput}
          multiline
          value={pgnInput}
          onChangeText={setPgnInput}
          placeholder="Paste PGN..."
          placeholderTextColor={COLORS.textMuted}
        />
        <Pressable style={styles.primaryBtn} onPress={handleParsePgn}>
          <Text style={styles.primaryBtnText}>Load PGN</Text>
        </Pressable>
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
    padding: SPACING.sm,
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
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
  evalPill: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  evalText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  evalBar: {
    width: 12,
    borderRadius: 4,
    backgroundColor: '#1F1E1C',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  evalWhite: {
    width: '100%',
    backgroundColor: '#EEEED2',
  },
  boardWrap: {
    flex: 1,
  },
  scrubber: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 6,
  },
  navBtn: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  navBtnText: {
    color: COLORS.textPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
  plyLabel: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  movesBar: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    maxHeight: 40,
  },
  movesBarContent: {
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  movePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  movePillActive: {
    backgroundColor: COLORS.primary,
  },
  movePillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  movePillTextActive: {
    color: COLORS.onPrimary,
    fontWeight: '800',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  coachText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  pgnInput: {
    backgroundColor: COLORS.surfaceLow,
    borderRadius: RADIUS.sm,
    padding: 10,
    color: COLORS.textPrimary,
    fontSize: 12,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderBottomWidth: 3,
    borderBottomColor: COLORS.primaryContainer,
    paddingVertical: 11,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: COLORS.onPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
});

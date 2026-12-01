import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChessBoard } from '../components/ChessBoard';
import { chessApi } from '../services/api';
import { type BoardThemeName, COLORS, RADIUS, SPACING } from '../theme/tokens';
import type { ParsedGame } from '../types/chess';

const SAMPLE_PGN = `[Event "Rapid Training Game"]
[White "You"]
[Black "Opponent"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 1-0`;

interface AnalyzeScreenProps {
  boardTheme: BoardThemeName;
}

export function AnalyzeScreen({ boardTheme }: AnalyzeScreenProps) {
  const [username, setUsername] = useState('');
  const [pgnInput, setPgnInput] = useState(SAMPLE_PGN);
  const [parsedGame, setParsedGame] = useState<ParsedGame | null>(null);
  const [plyIndex, setPlyIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState('Import from Chess.com or paste a PGN to begin.');

  const currentFen =
    parsedGame && plyIndex > 0
      ? parsedGame.moves[plyIndex - 1]?.fen_after ?? parsedGame.starting_fen
      : parsedGame?.starting_fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const currentMove = parsedGame && plyIndex > 0 ? parsedGame.moves[plyIndex - 1] : undefined;

  const handleParsePgn = async () => {
    try {
      const game = await chessApi.parsePgn(pgnInput);
      setParsedGame(game);
      setPlyIndex(game.moves.length);
      setStatusMessage(`Loaded ${game.moves.length} plies from PGN.`);
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to parse PGN');
    }
  };

  const handleChessComLookup = async () => {
    if (!username.trim()) {
      return;
    }
    try {
      const profile = await chessApi.getChessComProfile(username);
      setStatusMessage(
        `Connected public Chess.com profile: ${profile.username} (ID ${profile.player_id ?? 'N/A'})`
      );
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Chess.com lookup failed');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Chess.com Public Import</Text>
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            placeholder="Chess.com username (e.g. hikaru)"
            placeholderTextColor={COLORS.textMuted}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />
          <Pressable style={styles.primaryBtn} onPress={handleChessComLookup}>
            <Text style={styles.primaryBtnText}>Verify</Text>
          </Pressable>
        </View>
      </View>

      <ChessBoard
        fen={currentFen}
        theme={boardTheme}
        interactive={false}
        lastMove={
          currentMove
            ? { from: currentMove.uci.slice(0, 2), to: currentMove.uci.slice(2, 4) }
            : null
        }
      />

      {parsedGame && (
        <View style={styles.replayBar}>
          <Pressable
            style={styles.navBtn}
            onPress={() => setPlyIndex((p) => Math.max(0, p - 1))}
          >
            <Text style={styles.navBtnText}>Prev</Text>
          </Pressable>
          <Text style={styles.plyText}>
            Ply {plyIndex} / {parsedGame.moves.length}
            {currentMove ? ` (${currentMove.san})` : ''}
          </Text>
          <Pressable
            style={styles.navBtn}
            onPress={() => setPlyIndex((p) => Math.min(parsedGame.moves.length, p + 1))}
          >
            <Text style={styles.navBtnText}>Next</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>AI Replay & Coach</Text>
        <Text style={styles.coachText}>{statusMessage}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>PGN Import</Text>
        <TextInput
          style={[styles.input, styles.pgnInput]}
          multiline
          value={pgnInput}
          onChangeText={setPgnInput}
          placeholder="Paste PGN here..."
          placeholderTextColor={COLORS.textMuted}
        />
        <Pressable style={styles.primaryBtn} onPress={handleParsePgn}>
          <Text style={styles.primaryBtnText}>Parse & Replay PGN</Text>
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
    padding: SPACING.md,
    gap: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  pgnInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#052E16',
    fontWeight: '700',
    fontSize: 14,
  },
  replayBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
  },
  navBtn: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  navBtnText: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  plyText: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  coachText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
});

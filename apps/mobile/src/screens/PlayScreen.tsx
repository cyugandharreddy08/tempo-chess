import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChessBoard } from '../components/ChessBoard';
import { ChessPieceSvg } from '../components/ChessPieceSvg';
import {
  type AiDifficulty,
  type LocalPositionInfo,
  applyLocalMove,
  inspectLocalPosition,
  pickAiMove,
} from '../engine/localChess';
import { type BoardThemeName, COLORS, RADIUS, SPACING } from '../theme/tokens';

interface PlayScreenProps {
  boardTheme: BoardThemeName;
}

const INITIAL_SECONDS = 600; // 10+0 Rapid

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function PlayScreen({ boardTheme }: PlayScreenProps) {
  const [history, setHistory] = useState<
    { fen: string; san: string; from: string; to: string }[]
  >([]);
  const [pos, setPos] = useState<LocalPositionInfo>(() => inspectLocalPosition());
  const [flipped, setFlipped] = useState(false);
  const [mode, setMode] = useState<'ai' | 'local'>('ai');
  const [difficulty, setDifficulty] = useState<AiDifficulty>('club');
  const [whiteClock, setWhiteClock] = useState(INITIAL_SECONDS);
  const [blackClock, setBlackClock] = useState(INITIAL_SECONDS);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isGameOver =
    pos.isCheckmate ||
    pos.isStalemate ||
    pos.isDraw ||
    whiteClock <= 0 ||
    blackClock <= 0;

  // Live countdown clock
  useEffect(() => {
    if (history.length === 0 || isGameOver) return;
    const id = setInterval(() => {
      if (pos.turn === 'white') {
        setWhiteClock((c) => Math.max(0, c - 1));
      } else {
        setBlackClock((c) => Math.max(0, c - 1));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [history.length, isGameOver, pos.turn]);

  // Trigger AI move when playing vs AI and it's Black's turn
  useEffect(() => {
    if (mode !== 'ai' || pos.turn !== 'black' || isGameOver) {
      return;
    }
    setIsAiThinking(true);
    aiTimerRef.current = setTimeout(() => {
      const aiUci = pickAiMove(pos.fen, difficulty);
      if (aiUci) {
        try {
          const outcome = applyLocalMove(pos.fen, aiUci);
          setPos(outcome.position);
          setHistory((prev) => [
            ...prev,
            {
              fen: outcome.position.fen,
              san: outcome.san,
              from: outcome.from,
              to: outcome.to,
            },
          ]);
        } catch {
          // Ignore invalid AI fallback
        }
      }
      setIsAiThinking(false);
    }, 320);

    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
  }, [difficulty, isGameOver, mode, pos.fen, pos.turn]);

  const handleUserMove = useCallback(
    (uci: string) => {
      if (isGameOver || isAiThinking) return;
      if (mode === 'ai' && pos.turn !== 'white') return;
      try {
        const outcome = applyLocalMove(pos.fen, uci);
        setPos(outcome.position);
        setHistory((prev) => [
          ...prev,
          {
            fen: outcome.position.fen,
            san: outcome.san,
            from: outcome.from,
            to: outcome.to,
          },
        ]);
      } catch {
        // Illegal move ignored
      }
    },
    [isAiThinking, isGameOver, mode, pos.fen, pos.turn]
  );

  const handleNewGame = () => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    setIsAiThinking(false);
    setHistory([]);
    setPos(inspectLocalPosition());
    setWhiteClock(INITIAL_SECONDS);
    setBlackClock(INITIAL_SECONDS);
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const stepsBack = mode === 'ai' && pos.turn === 'white' && history.length >= 2 ? 2 : 1;
    const nextHistory = history.slice(0, history.length - stepsBack);
    const targetFen = nextHistory[nextHistory.length - 1]?.fen;
    setHistory(nextHistory);
    setPos(inspectLocalPosition(targetFen));
  };

  const lastMove = useMemo(() => {
    const last = history[history.length - 1];
    return last ? { from: last.from, to: last.to } : null;
  }, [history]);

  const gameResultText = useMemo(() => {
    if (pos.isCheckmate) {
      return pos.turn === 'white' ? 'Black wins by checkmate' : 'White wins by checkmate';
    }
    if (pos.isStalemate) return 'Draw by stalemate';
    if (pos.isDraw) return 'Draw';
    if (whiteClock <= 0) return 'Black wins on time';
    if (blackClock <= 0) return 'White wins on time';
    return null;
  }, [blackClock, pos.isCheckmate, pos.isDraw, pos.isStalemate, pos.turn, whiteClock]);

  const botRating = difficulty === 'casual' ? 850 : difficulty === 'club' ? 1350 : 1750;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Move Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.moveStrip}
        contentContainerStyle={styles.moveStripContent}
      >
        {history.length === 0 ? (
          <Text style={styles.moveStripPlaceholder}>10+0 Rapid · Tap or drag a piece to start</Text>
        ) : (
          history.map((item, idx) => (
            <View
              key={`${idx}-${item.san}`}
              style={[
                styles.moveChip,
                idx === history.length - 1 && styles.moveChipActive,
              ]}
            >
              <Text
                style={[
                  styles.moveChipText,
                  idx === history.length - 1 && styles.moveChipTextActive,
                ]}
              >
                {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                {item.san}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      {/* Top Player Bar (Black / Opponent) */}
      <View style={styles.playerBar}>
        <View style={styles.playerInfo}>
          <View style={styles.avatarDark}>
            <Text style={styles.avatarText}>{mode === 'ai' ? '🤖' : '♟'}</Text>
          </View>
          <View>
            <Text style={styles.playerName}>
              {mode === 'ai' ? `Coach Tempo (${botRating})` : 'Player 2 (Black)'}
            </Text>
            <View style={styles.capturedRow}>
              {pos.capturedByBlack.slice(0, 8).map((pt, i) => (
                <ChessPieceSvg key={`${pt}-${i}`} piece={pt.toUpperCase()} size={14} />
              ))}
              {pos.materialAdvantage < 0 && (
                <Text style={styles.matAdv}>+{Math.abs(pos.materialAdvantage)}</Text>
              )}
            </View>
          </View>
        </View>
        <View
          style={[
            styles.clockBox,
            pos.turn === 'black' && !isGameOver && styles.clockBoxActive,
          ]}
        >
          <Text
            style={[
              styles.clockText,
              pos.turn === 'black' && !isGameOver && styles.clockTextActive,
            ]}
          >
            {formatClock(blackClock)}
          </Text>
        </View>
      </View>

      {/* Chess.com-style Animated Board */}
      <ChessBoard
        fen={pos.fen}
        legalMoves={isGameOver ? [] : pos.legalMoves}
        lastMove={lastMove}
        kingInCheckSquare={pos.kingInCheckSquare}
        theme={boardTheme}
        flipped={flipped}
        interactive={!isGameOver && !isAiThinking}
        onMove={handleUserMove}
      />

      {/* Bottom Player Bar (White / You) */}
      <View style={styles.playerBar}>
        <View style={styles.playerInfo}>
          <View style={styles.avatarLight}>
            <Text style={styles.avatarText}>♔</Text>
          </View>
          <View>
            <Text style={styles.playerName}>You (1,420)</Text>
            <View style={styles.capturedRow}>
              {pos.capturedByWhite.slice(0, 8).map((pt, i) => (
                <ChessPieceSvg key={`${pt}-${i}`} piece={pt} size={14} />
              ))}
              {pos.materialAdvantage > 0 && (
                <Text style={styles.matAdv}>+{pos.materialAdvantage}</Text>
              )}
            </View>
          </View>
        </View>
        <View
          style={[
            styles.clockBox,
            pos.turn === 'white' && !isGameOver && styles.clockBoxActive,
          ]}
        >
          <Text
            style={[
              styles.clockText,
              pos.turn === 'white' && !isGameOver && styles.clockTextActive,
            ]}
          >
            {formatClock(whiteClock)}
          </Text>
        </View>
      </View>

      {gameResultText && (
        <View style={styles.resultBanner}>
          <Text style={styles.resultTitle}>{gameResultText}</Text>
          <Pressable style={styles.rematchBtn} onPress={handleNewGame}>
            <Text style={styles.rematchText}>Rematch</Text>
          </Pressable>
        </View>
      )}

      {/* Mode & Difficulty Controls */}
      <View style={styles.controlsCard}>
        <View style={styles.controlRow}>
          <Pressable
            style={[styles.segBtn, mode === 'ai' && styles.segBtnActive]}
            onPress={() => {
              setMode('ai');
              handleNewGame();
            }}
          >
            <Text style={[styles.segText, mode === 'ai' && styles.segTextActive]}>
              vs Bot
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, mode === 'local' && styles.segBtnActive]}
            onPress={() => {
              setMode('local');
              handleNewGame();
            }}
          >
            <Text style={[styles.segText, mode === 'local' && styles.segTextActive]}>
              Pass & Play
            </Text>
          </Pressable>
        </View>

        {mode === 'ai' && (
          <View style={styles.controlRow}>
            {(['casual', 'club', 'master'] as AiDifficulty[]).map((lvl) => (
              <Pressable
                key={lvl}
                style={[styles.diffBtn, difficulty === lvl && styles.diffBtnActive]}
                onPress={() => setDifficulty(lvl)}
              >
                <Text style={[styles.diffText, difficulty === lvl && styles.diffTextActive]}>
                  {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.controlRow}>
          <Pressable style={styles.utilBtn} onPress={() => setFlipped((f) => !f)}>
            <Text style={styles.utilText}>Flip</Text>
          </Pressable>
          <Pressable style={styles.utilBtn} onPress={handleUndo}>
            <Text style={styles.utilText}>Undo</Text>
          </Pressable>
          <Pressable style={styles.newGameBtn} onPress={handleNewGame}>
            <Text style={styles.newGameText}>New Game</Text>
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
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  moveStrip: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    maxHeight: 38,
  },
  moveStripContent: {
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    gap: 6,
  },
  moveStripPlaceholder: {
    color: COLORS.textMuted,
    fontSize: 12,
    paddingVertical: 8,
  },
  moveChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  moveChipActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  moveChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  moveChipTextActive: {
    color: COLORS.textPrimary,
  },
  playerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  playerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  avatarDark: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLight: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
  },
  playerName: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  capturedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 16,
  },
  matAdv: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  clockBox: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    minWidth: 74,
    alignItems: 'center',
  },
  clockBoxActive: {
    backgroundColor: '#FFFFFF',
  },
  clockText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '800',
  },
  clockTextActive: {
    color: '#1A1917',
  },
  resultBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primary,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  rematchBtn: {
    backgroundColor: COLORS.primary,
    borderBottomWidth: 3,
    borderBottomColor: COLORS.primaryContainer,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  rematchText: {
    color: COLORS.onPrimary,
    fontWeight: '800',
    fontSize: 13,
  },
  controlsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    gap: SPACING.sm,
  },
  controlRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceLow,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  segText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  segTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  diffBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceLow,
    alignItems: 'center',
  },
  diffBtnActive: {
    backgroundColor: COLORS.accentContainer,
  },
  diffText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  diffTextActive: {
    color: COLORS.onAccentContainer,
    fontWeight: '700',
  },
  utilBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  utilText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  newGameBtn: {
    flex: 1.4,
    backgroundColor: COLORS.primary,
    borderBottomWidth: 3,
    borderBottomColor: COLORS.primaryContainer,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  newGameText: {
    color: COLORS.onPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
});

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { BOARD_THEMES, type BoardThemeName, COLORS, RADIUS } from '../theme/tokens';
import type { LegalMoveInfo } from '../types/chess';
import { ChessPieceSvg } from './ChessPieceSvg';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

interface ChessBoardProps {
  fen: string;
  legalMoves?: LegalMoveInfo[];
  lastMove?: { from: string; to: string } | null;
  kingInCheckSquare?: string | null;
  theme?: BoardThemeName;
  flipped?: boolean;
  interactive?: boolean;
  showCoordinates?: boolean;
  onMove?: (uci: string) => void;
}

function parseFenBoard(fen: string): (string | null)[][] {
  const placement = fen.split(' ')[0] ?? '8/8/8/8/8/8/8/8';
  return placement.split('/').map((row) => {
    const squares: (string | null)[] = [];
    for (const ch of row) {
      const empty = Number(ch);
      if (Number.isInteger(empty) && empty > 0) {
        for (let i = 0; i < empty; i += 1) squares.push(null);
      } else {
        squares.push(ch);
      }
    }
    while (squares.length < 8) squares.push(null);
    return squares.slice(0, 8);
  });
}

function squareToCoords(
  square: string,
  flipped: boolean,
  squareSize: number
): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankNum = Number(square[1]);
  const rIdx = 8 - rankNum;
  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rIdx : rIdx;
  return { x: col * squareSize, y: row * squareSize };
}

function coordsToSquare(
  x: number,
  y: number,
  flipped: boolean,
  squareSize: number
): string | null {
  const col = Math.floor(x / squareSize);
  const row = Math.floor(y / squareSize);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  const fIdx = flipped ? 7 - col : col;
  const rIdx = flipped ? 7 - row : row;
  const fileChar = FILES[fIdx];
  const rankNum = 8 - rIdx;
  return fileChar ? `${fileChar}${rankNum}` : null;
}

export function ChessBoard({
  fen,
  legalMoves = [],
  lastMove = null,
  kingInCheckSquare = null,
  theme = 'tournament',
  flipped = false,
  interactive = true,
  showCoordinates = true,
  onMove,
}: ChessBoardProps) {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 16, 440);
  const squareSize = boardSize / 8;
  const palette = BOARD_THEMES[theme];

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [promotionOptions, setPromotionOptions] = useState<LegalMoveInfo[] | null>(null);

  // Dragging state
  const [dragState, setDragState] = useState<{
    from: string;
    piece: string;
    hoverSquare: string | null;
  } | null>(null);
  const dragPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const dragScale = useRef(new Animated.Value(1)).current;

  // Last-move slide animation
  const slideAnim = useRef(new Animated.Value(1)).current;
  const prevLastMoveRef = useRef<string | null>(null);

  useEffect(() => {
    const key = lastMove ? `${lastMove.from}-${lastMove.to}` : null;
    if (key && key !== prevLastMoveRef.current) {
      prevLastMoveRef.current = key;
      slideAnim.setValue(0);
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [lastMove, slideAnim]);

  const matrix = useMemo(() => parseFenBoard(fen), [fen]);

  const targetsByFrom = useMemo(() => {
    const map = new Map<string, LegalMoveInfo[]>();
    for (const mv of legalMoves) {
      const list = map.get(mv.from) ?? [];
      list.push(mv);
      map.set(mv.from, list);
    }
    return map;
  }, [legalMoves]);

  const legalTargetsForSelected = useMemo(() => {
    const activeFrom = dragState?.from ?? selectedSquare;
    if (!activeFrom) return new Map<string, LegalMoveInfo[]>();
    const moves = targetsByFrom.get(activeFrom) ?? [];
    const map = new Map<string, LegalMoveInfo[]>();
    for (const mv of moves) {
      const list = map.get(mv.to) ?? [];
      list.push(mv);
      map.set(mv.to, list);
    }
    return map;
  }, [dragState?.from, selectedSquare, targetsByFrom]);

  const dispatchMove = (movesForSquare: LegalMoveInfo[]) => {
    if (!onMove || movesForSquare.length === 0) return;
    if (movesForSquare.length > 1 && movesForSquare.some((m) => m.is_promotion)) {
      setPromotionOptions(movesForSquare);
      return;
    }
    const chosen = movesForSquare[0];
    if (chosen) {
      onMove(chosen.uci);
    }
  };

  const handleSquareTap = (square: string, piece: string | null) => {
    if (!interactive || !onMove) return;

    const matchingMoves = legalTargetsForSelected.get(square);
    if (matchingMoves && matchingMoves.length > 0) {
      setSelectedSquare(null);
      dispatchMove(matchingMoves);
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

  // Drag-and-drop PanResponder over the board
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          interactive && (Math.abs(gesture.dx) > 6 || Math.abs(gesture.dy) > 6),
        onPanResponderGrant: (evt) => {
          if (!interactive) return;
          const { locationX, locationY } = evt.nativeEvent;
          const sq = coordsToSquare(locationX, locationY, flipped, squareSize);
          if (!sq || !targetsByFrom.has(sq)) return;
          const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
          const rIdx = 8 - Number(sq[1]);
          const piece = matrix[rIdx]?.[fileIdx] ?? null;
          if (!piece) return;

          setSelectedSquare(sq);
          dragPos.setValue({
            x: locationX - squareSize * 0.55,
            y: locationY - squareSize * 0.85,
          });
          Animated.spring(dragScale, {
            toValue: 1.25,
            useNativeDriver: true,
            speed: 40,
          }).start();
          setDragState({ from: sq, piece, hoverSquare: sq });
        },
        onPanResponderMove: (evt) => {
          if (!dragState) return;
          const { locationX, locationY } = evt.nativeEvent;
          dragPos.setValue({
            x: locationX - squareSize * 0.55,
            y: locationY - squareSize * 0.85,
          });
          const hover = coordsToSquare(locationX, locationY, flipped, squareSize);
          if (hover !== dragState.hoverSquare) {
            setDragState((prev) => (prev ? { ...prev, hoverSquare: hover } : null));
          }
        },
        onPanResponderRelease: (evt) => {
          if (!dragState) return;
          const { locationX, locationY } = evt.nativeEvent;
          const targetSq = coordsToSquare(locationX, locationY, flipped, squareSize);
          const validMoves = targetSq ? targetsByFrom.get(dragState.from)?.filter((m) => m.to === targetSq) : undefined;

          Animated.spring(dragScale, {
            toValue: 1,
            useNativeDriver: true,
          }).start();
          setDragState(null);

          if (validMoves && validMoves.length > 0) {
            setSelectedSquare(null);
            dispatchMove(validMoves);
          }
        },
        onPanResponderTerminate: () => {
          setDragState(null);
        },
      }),
    [dragScale, dragPos, dragState, flipped, interactive, matrix, squareSize, targetsByFrom]
  );

  const rankIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const fileIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const slideDelta = useMemo(() => {
    if (!lastMove) return { dx: 0, dy: 0 };
    const fromPt = squareToCoords(lastMove.from, flipped, squareSize);
    const toPt = squareToCoords(lastMove.to, flipped, squareSize);
    return { dx: fromPt.x - toPt.x, dy: fromPt.y - toPt.y };
  }, [flipped, lastMove, squareSize]);

  return (
    <View style={styles.wrapper}>
      <View
        style={[styles.boardFrame, { width: boardSize, height: boardSize }]}
        accessibilityLabel="Chessboard"
        {...panResponder.panHandlers}
      >
        {rankIndices.map((rIdx, visualRow) => (
          <View key={rIdx} style={styles.row}>
            {fileIndices.map((fIdx, visualCol) => {
              const rankNumber = 8 - rIdx;
              const fileChar = FILES[fIdx] ?? 'a';
              const squareName = `${fileChar}${rankNumber}`;
              const isLight = (rIdx + fIdx) % 2 === 0;
              const piece = matrix[rIdx]?.[fIdx] ?? null;
              const isSelected = selectedSquare === squareName;
              const isLastMove =
                lastMove?.from === squareName || lastMove?.to === squareName;
              const isCheck = kingInCheckSquare === squareName;
              const isHoverTarget =
                dragState?.hoverSquare === squareName &&
                legalTargetsForSelected.has(squareName);
              const legalTargets = legalTargetsForSelected.get(squareName);
              const isCaptureTarget = Boolean(legalTargets?.some((m) => m.is_capture));
              const isDraggedOrigin = dragState?.from === squareName;
              const isAnimatedDest = lastMove?.to === squareName && !isDraggedOrigin;

              const coordColor = isLight ? palette.dark : palette.light;

              const translateX = isAnimatedDest
                ? slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [slideDelta.dx, 0],
                  })
                : 0;
              const translateY = isAnimatedDest
                ? slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [slideDelta.dy, 0],
                  })
                : 0;

              return (
                <Pressable
                  key={squareName}
                  onPress={() => handleSquareTap(squareName, piece)}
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

                  {isCheck && (
                    <View
                      style={[
                        StyleSheet.absoluteFillObject,
                        { backgroundColor: 'rgba(235, 64, 52, 0.72)' },
                      ]}
                    />
                  )}

                  {isHoverTarget && (
                    <View
                      style={[
                        StyleSheet.absoluteFillObject,
                        {
                          borderWidth: 3,
                          borderColor: 'rgba(255, 255, 255, 0.75)',
                        },
                      ]}
                    />
                  )}

                  {showCoordinates && visualCol === 0 && (
                    <Text style={[styles.rankCoord, { color: coordColor }]}>
                      {rankNumber}
                    </Text>
                  )}

                  {showCoordinates && visualRow === 7 && (
                    <Text style={[styles.fileCoord, { color: coordColor }]}>
                      {fileChar}
                    </Text>
                  )}

                  {piece && !isDraggedOrigin && (
                    <Animated.View
                      style={{
                        transform: isAnimatedDest
                          ? [{ translateX }, { translateY }]
                          : [],
                      }}
                    >
                      <ChessPieceSvg piece={piece} size={squareSize * 0.86} />
                    </Animated.View>
                  )}

                  {legalTargets && !isCaptureTarget && (
                    <View
                      style={[
                        styles.legalDot,
                        {
                          width: squareSize * 0.3,
                          height: squareSize * 0.3,
                          borderRadius: squareSize * 0.15,
                          backgroundColor: palette.legalDot,
                        },
                      ]}
                    />
                  )}

                  {legalTargets && isCaptureTarget && (
                    <View
                      style={[
                        styles.captureRing,
                        {
                          width: squareSize * 0.88,
                          height: squareSize * 0.88,
                          borderRadius: squareSize * 0.44,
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

        {dragState && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.dragOverlay,
              {
                width: squareSize,
                height: squareSize,
                transform: [
                  { translateX: dragPos.x },
                  { translateY: dragPos.y },
                  { scale: dragScale },
                ],
              },
            ]}
          >
            <ChessPieceSvg piece={dragState.piece} size={squareSize * 0.92} />
          </Animated.View>
        )}
      </View>

      <Modal
        visible={promotionOptions !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPromotionOptions(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPromotionOptions(null)}
        >
          <View style={styles.promoCard}>
            <Text style={styles.promoTitle}>Promote Pawn</Text>
            <View style={styles.promoRow}>
              {(['q', 'r', 'b', 'n'] as const).map((promo) => {
                const match = promotionOptions?.find((m) => m.uci.endsWith(promo));
                if (!match) return null;
                const isWhitePromo = match.to.endsWith('8');
                const pieceChar = isWhitePromo ? promo.toUpperCase() : promo;
                return (
                  <Pressable
                    key={promo}
                    style={styles.promoOption}
                    onPress={() => {
                      setPromotionOptions(null);
                      onMove?.(match.uci);
                    }}
                  >
                    <ChessPieceSvg piece={pieceChar} size={46} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  boardFrame: {
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    alignSelf: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
  },
  row: {
    flexDirection: 'row',
  },
  square: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankCoord: {
    position: 'absolute',
    top: 2,
    left: 3,
    fontSize: 10,
    fontWeight: '700',
  },
  fileCoord: {
    position: 'absolute',
    bottom: 1,
    right: 3,
    fontSize: 10,
    fontWeight: '700',
  },
  legalDot: {
    position: 'absolute',
  },
  captureRing: {
    position: 'absolute',
    borderWidth: 3.5,
  },
  dragOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    alignItems: 'center',
    gap: 12,
  },
  promoTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  promoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  promoOption: {
    backgroundColor: COLORS.surfaceElevated,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});

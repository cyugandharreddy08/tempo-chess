import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChessPieceSvg } from '../components/ChessPieceSvg';
import { WeaknessRadarCard } from '../components/WeaknessRadarCard';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';
import type { SkillProfile } from '../types/chess';

export type TabName = 'Home' | 'Play' | 'Analyze' | 'Learn' | 'Profile';

interface HomeScreenProps {
  profile: SkillProfile;
  onNavigate: (tab: TabName) => void;
}

export function HomeScreen({ profile, onNavigate }: HomeScreenProps) {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Chess.com-style Primary Play Banner */}
      <Pressable
        style={styles.playHeroBtn}
        onPress={() => onNavigate('Play')}
      >
        <View style={styles.playHeroLeft}>
          <ChessPieceSvg piece="K" size={38} />
          <View>
            <Text style={styles.playHeroTitle}>Play Chess</Text>
            <Text style={styles.playHeroSub}>10 min Rapid · vs Bot or Pass & Play</Text>
          </View>
        </View>
        <Text style={styles.playHeroArrow}>▶</Text>
      </Pressable>

      <View style={styles.planHeader}>
        <View style={styles.planHeaderLeft}>
          <Text style={styles.heroTitle}>Your daily plan</Text>
          <Text style={styles.heroSubtitle}>
            Three activities tuned to your recent games.
          </Text>
        </View>
        <Text style={styles.doneCount}>1 / 3 done</Text>
      </View>

      {/* Featured Daily Puzzle Card */}
      <View style={styles.featuredCard}>
        <View style={styles.featuredTop}>
          <View style={styles.featuredTitleRow}>
            <Text style={styles.featuredTitle}>Daily puzzle</Text>
            <View style={styles.tagPill}>
              <Text style={styles.tagPillText}>Knight fork</Text>
            </View>
          </View>
          <Text style={styles.ratingText}>1450</Text>
        </View>
        <Text style={styles.featuredMeta}>
          5 min · From your tactical weakness model
        </Text>

        <View style={styles.puzzlePreviewBox}>
          <View style={styles.miniBoard}>
            {[
              ['q', null, null, 'k'],
              [null, 'r', 'p', 'p'],
              [null, null, null, null],
              [null, null, 'N', null],
            ].map((row, r) => (
              <View key={r} style={styles.miniRow}>
                {row.map((piece, c) => (
                  <View
                    key={c}
                    style={[
                      styles.miniSquare,
                      { backgroundColor: (r + c) % 2 === 0 ? '#EEEED2' : '#769656' },
                    ]}
                  >
                    {piece && <ChessPieceSvg piece={piece} size={18} />}
                  </View>
                ))}
              </View>
            ))}
          </View>
          <View style={styles.puzzlePreviewText}>
            <Text style={styles.turnLabel}>WHITE TO MOVE</Text>
            <Text style={styles.puzzlePrompt}>
              Find the forcing move that wins the exchange.
            </Text>
            <Text style={styles.puzzleMoveMeta}>Move 24 · Middlegame</Text>
          </View>
        </View>

        <View style={styles.featuredActions}>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => onNavigate('Learn')}
          >
            <Text style={styles.primaryBtnText}>Start puzzle</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => onNavigate('Learn')}
          >
            <Text style={styles.secondaryBtnText}>Hint</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        style={styles.activityCard}
        onPress={() => onNavigate('Learn')}
      >
        <View style={styles.activityTop}>
          <Text style={styles.activityTitle}>Endgame: Lucena position</Text>
          <Text style={styles.durationText}>10 min</Text>
        </View>
        <Text style={styles.activitySub}>
          Continue your active lesson · 65% complete
        </Text>
        <View style={styles.progressTrack}>
          <View style={styles.progressFill} />
        </View>
      </Pressable>

      <Pressable
        style={styles.activityCard}
        onPress={() => onNavigate('Analyze')}
      >
        <View style={styles.activityTop}>
          <Text style={styles.activityTitle}>Analyze latest game</Text>
          <Text style={styles.durationText}>6 min</Text>
        </View>
        <Text style={styles.activitySub}>
          2 missed tactics vs. Mikhail_92 · 10+0 Rapid
        </Text>
      </Pressable>

      <WeaknessRadarCard profile={profile} />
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
  playHeroBtn: {
    backgroundColor: COLORS.primary,
    borderBottomWidth: 4,
    borderBottomColor: COLORS.primaryContainer,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  playHeroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  playHeroTitle: {
    color: COLORS.onPrimary,
    fontSize: 19,
    fontWeight: '800',
  },
  playHeroSub: {
    color: COLORS.onPrimary,
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.85,
  },
  playHeroArrow: {
    color: COLORS.onPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginTop: 4,
  },
  planHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  heroTitle: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  heroSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  doneCount: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  featuredCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  featuredTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  featuredTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  featuredTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  tagPill: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  tagPillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  ratingText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  featuredMeta: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: -8,
  },
  puzzlePreviewBox: {
    backgroundColor: COLORS.surfaceLow,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  miniBoard: {
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniRow: {
    flexDirection: 'row',
  },
  miniSquare: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puzzlePreviewText: {
    flex: 1,
    gap: 3,
  },
  turnLabel: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  puzzlePrompt: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  puzzleMoveMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  featuredActions: {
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
  primaryBtnText: {
    color: COLORS.onPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  activityCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 6,
  },
  activityTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activityTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  durationText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  activitySub: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  progressTrack: {
    height: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    width: '65%',
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
  },
});

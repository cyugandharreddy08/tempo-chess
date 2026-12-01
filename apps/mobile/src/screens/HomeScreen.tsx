import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
      <View style={styles.planHeader}>
        <View style={styles.planHeaderLeft}>
          <Text style={styles.heroTitle}>Your daily plan</Text>
          <Text style={styles.heroSubtitle}>
            Three activities tuned to your recent games.
          </Text>
        </View>
        <Text style={styles.doneCount}>1 / 3 done</Text>
      </View>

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
          <Text style={styles.turnLabel}>WHITE TO MOVE</Text>
          <Text style={styles.puzzlePrompt}>
            Find the forcing move that wins the exchange.
          </Text>
          <Text style={styles.puzzleMoveMeta}>Move 24 · Middlegame</Text>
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
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  planHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  heroTitle: {
    color: COLORS.textPrimary,
    fontSize: 26,
    fontWeight: '700',
  },
  heroSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  doneCount: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  featuredCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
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
    fontSize: 18,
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
    fontWeight: '700',
  },
  featuredMeta: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: -8,
  },
  puzzlePreviewBox: {
    backgroundColor: COLORS.surfaceLow,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 4,
  },
  turnLabel: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  puzzlePrompt: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '500',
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
    paddingVertical: 12,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: COLORS.onPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 18,
    paddingVertical: 12,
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

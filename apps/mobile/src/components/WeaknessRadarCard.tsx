import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';
import type { SkillProfile } from '../types/chess';

interface WeaknessRadarCardProps {
  profile: SkillProfile;
}

interface MetricRowProps {
  label: string;
  value: number;
}

function MetricRow({ label, value }: MetricRowProps) {
  const barColor =
    value >= 75 ? COLORS.primary : value >= 55 ? COLORS.accent : COLORS.danger;

  return (
    <View style={styles.metricRow}>
      <View style={styles.metricHeader}>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={styles.metricValue}>{value}/100</Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.max(4, Math.min(100, value))}%`, backgroundColor: barColor },
          ]}
        />
      </View>
    </View>
  );
}

export function WeaknessRadarCard({ profile }: WeaknessRadarCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.eyebrow}>PERSONAL CHESS INTELLIGENCE</Text>
          <Text style={styles.title}>{profile.playingLevel} Profile</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{profile.gamesAnalyzed} games</Text>
        </View>
      </View>

      <MetricRow label="Tactical awareness" value={profile.tacticalAwareness} />
      <MetricRow label="Opening knowledge" value={profile.openingKnowledge} />
      <MetricRow label="Endgame" value={profile.endgame} />
      <MetricRow label="King safety" value={profile.kingSafety} />
      <MetricRow label="Calculation" value={profile.calculation} />

      <View style={styles.priorityBox}>
        <Text style={styles.priorityLabel}>Suggested Training Priority</Text>
        <Text style={styles.priorityText}>{profile.suggestedPriority}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  eyebrow: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  badge: {
    backgroundColor: COLORS.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  badgeText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  metricRow: {
    gap: 4,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  metricValue: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  track: {
    height: 7,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  priorityBox: {
    marginTop: SPACING.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  priorityLabel: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  priorityText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
});

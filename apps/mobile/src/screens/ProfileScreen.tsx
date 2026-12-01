import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WeaknessRadarCard } from '../components/WeaknessRadarCard';
import { type OtaStatus, otaManager } from '../ota/OtaUpdateManager';
import { BOARD_THEMES, type BoardThemeName, COLORS, RADIUS, SPACING } from '../theme/tokens';
import type { SkillProfile } from '../types/chess';

interface ProfileScreenProps {
  profile: SkillProfile;
  boardTheme: BoardThemeName;
  onChangeBoardTheme: (theme: BoardThemeName) => void;
}

export function ProfileScreen({
  profile,
  boardTheme,
  onChangeBoardTheme,
}: ProfileScreenProps) {
  const [otaStatus, setOtaStatus] = useState<OtaStatus>(() => otaManager.getStatus());

  const handleCheckOta = async () => {
    const next = await otaManager.checkForUpdate();
    setOtaStatus(next);
  };

  const handleApplyOta = async () => {
    const next = await otaManager.applyPendingUpdate();
    setOtaStatus(next);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <WeaknessRadarCard profile={profile} />

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Board Theme</Text>
        <View style={styles.themeRow}>
          {(Object.keys(BOARD_THEMES) as BoardThemeName[]).map((key) => {
            const active = key === boardTheme;
            return (
              <Pressable
                key={key}
                style={[styles.themeChip, active && styles.themeChipActive]}
                onPress={() => onChangeBoardTheme(key)}
              >
                <Text style={[styles.themeChipText, active && styles.themeChipTextActive]}>
                  {BOARD_THEMES[key].name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.eyebrow}>ATTENDO-STYLE OTA SYSTEM</Text>
        <Text style={styles.sectionTitle}>App & Bundle Updates</Text>
        <Text style={styles.metaText}>
          Native Runtime: {otaStatus.runtimeVersion} · Bundle: {otaStatus.activeBundleVersion} · Channel: {otaStatus.channel}
        </Text>
        <Text style={styles.statusMsg}>{otaStatus.message}</Text>

        <View style={styles.otaActions}>
          <Pressable style={styles.secondaryBtn} onPress={handleCheckOta}>
            <Text style={styles.secondaryBtnText}>Check for Updates</Text>
          </Pressable>
          {otaStatus.pendingUpdate && (
            <Pressable style={styles.primaryBtn} onPress={handleApplyOta}>
              <Text style={styles.primaryBtnText}>Apply Update</Text>
            </Pressable>
          )}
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
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  eyebrow: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  themeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  themeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  themeChipActive: {
    backgroundColor: COLORS.primaryMuted,
    borderColor: COLORS.primary,
  },
  themeChipText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  themeChipTextActive: {
    color: COLORS.primary,
  },
  metaText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  statusMsg: {
    color: COLORS.textPrimary,
    fontSize: 13,
  },
  otaActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontWeight: '600',
    fontSize: 13,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#052E16',
    fontWeight: '700',
    fontSize: 13,
  },
});

import React, { useEffect, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { otaManager } from './src/ota/OtaUpdateManager';
import { AnalyzeScreen } from './src/screens/AnalyzeScreen';
import { HomeScreen, type TabName } from './src/screens/HomeScreen';
import { LearnScreen } from './src/screens/LearnScreen';
import { PlayScreen } from './src/screens/PlayScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { type BoardThemeName, COLORS, SPACING } from './src/theme/tokens';
import type { SkillProfile } from './src/types/chess';

const TABS: TabName[] = ['Home', 'Play', 'Analyze', 'Learn', 'Profile'];

const DEFAULT_PROFILE: SkillProfile = {
  playingLevel: 'Intermediate',
  gamesAnalyzed: 126,
  tacticalAwareness: 72,
  openingKnowledge: 81,
  endgame: 43,
  kingSafety: 56,
  calculation: 64,
  suggestedPriority: 'Endgame fundamentals, followed by king safety.',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabName>('Home');
  const [boardTheme, setBoardTheme] = useState<BoardThemeName>('tournament');

  useEffect(() => {
    void otaManager.checkForUpdate();
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoGlyph}>♜</Text>
            </View>
            <View>
              <Text style={styles.brandTitle}>Tempo</Text>
              <Text style={styles.brandSub}>1,420 · Intermediate</Text>
            </View>
          </View>
          <View style={styles.streakBadge}>
            <Text style={styles.streakBadgeText}>14d streak</Text>
          </View>
        </View>

        <View style={styles.body}>
          {activeTab === 'Home' && (
            <HomeScreen profile={DEFAULT_PROFILE} onNavigate={setActiveTab} />
          )}
          {activeTab === 'Play' && <PlayScreen boardTheme={boardTheme} />}
          {activeTab === 'Analyze' && <AnalyzeScreen boardTheme={boardTheme} />}
          {activeTab === 'Learn' && <LearnScreen boardTheme={boardTheme} />}
          {activeTab === 'Profile' && (
            <ProfileScreen
              profile={DEFAULT_PROFILE}
              boardTheme={boardTheme}
              onChangeBoardTheme={setBoardTheme}
            />
          )}
        </View>

        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const active = tab === activeTab;
            return (
              <Pressable
                key={tab}
                style={styles.tabItem}
                onPress={() => setActiveTab(tab)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {tab}
                </Text>
                {active && <View style={styles.activeDot} />}
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.bg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlyph: {
    color: COLORS.onPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  brandTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 20,
  },
  brandSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  streakBadge: {
    backgroundColor: COLORS.accentContainer,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  streakBadgeText: {
    color: COLORS.onAccentContainer,
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  activeDot: {
    width: 18,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
});

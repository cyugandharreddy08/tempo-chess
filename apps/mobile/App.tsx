import React, { useEffect, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ChessPieceSvg } from './src/components/ChessPieceSvg';
import { otaManager } from './src/ota/OtaUpdateManager';
import { AnalyzeScreen } from './src/screens/AnalyzeScreen';
import { HomeScreen, type TabName } from './src/screens/HomeScreen';
import { LearnScreen } from './src/screens/LearnScreen';
import { PlayScreen } from './src/screens/PlayScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { type BoardThemeName, COLORS, SPACING } from './src/theme/tokens';
import type { SkillProfile } from './src/types/chess';

const TABS: { name: TabName; label: string; iconPath: string }[] = [
  {
    name: 'Home',
    label: 'Home',
    iconPath: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  },
  {
    name: 'Play',
    label: 'Play',
    iconPath: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 9H7V7h5v5zm5 5h-5v-5h5v5z',
  },
  {
    name: 'Learn',
    label: 'Puzzles',
    iconPath: 'M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5a2.5 2.5 0 0 0-5 0V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5a2.7 2.7 0 0 1 0 5.4H2V20c0 1.1.9 2 2 2h3.8v-1.5a2.7 2.7 0 0 1 5.4 0V22H17c1.1 0 2-.9 2-2v-4h1.5a2.5 2.5 0 0 0 0-5z',
  },
  {
    name: 'Analyze',
    label: 'Analyze',
    iconPath: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z',
  },
  {
    name: 'Profile',
    label: 'More',
    iconPath: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  },
];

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
              <ChessPieceSvg piece="p" size={24} />
            </View>
            <View>
              <Text style={styles.brandTitle}>Tempo</Text>
              <Text style={styles.brandSub}>1,420 · Intermediate</Text>
            </View>
          </View>
          <View style={styles.streakBadge}>
            <Text style={styles.streakBadgeText}>🔥 14d streak</Text>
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
            const active = tab.name === activeTab;
            const color = active ? COLORS.primary : COLORS.textMuted;
            return (
              <Pressable
                key={tab.name}
                style={styles.tabItem}
                onPress={() => setActiveTab(tab.name)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path d={tab.iconPath} fill={color} />
                </Svg>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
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
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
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
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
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
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
});

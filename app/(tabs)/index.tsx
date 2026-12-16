import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { useSettingsStore, convertCurrency } from '../../src/stores/settingsStore';
import { StatCard } from '../../src/components/StatCard';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { CoinAvatar } from '../../src/components/CoinAvatar';
import { Badge } from '../../src/components/Badge';
import { specimenRepository } from '../../src/db/repositories/specimenRepository';

export default function HomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { specimens, statistics, loadSpecimens, isLoading } = useCollectionStore();
  const currency = useSettingsStore((s) => s.currency);
  const formatPrice = useSettingsStore((s) => s.formatPrice);

  useEffect(() => {
    loadSpecimens();
  }, [loadSpecimens]);

  // Compute currency-normalized total valuation across all specimens (not filtered search results)
  const { recentCoins, totalPortfolioDisplay } = useMemo(() => {
    const all = specimenRepository.list({ sortBy: 'created_at', sortOrder: 'desc' });
    let totalInDisplayCurrency = 0;
    for (const s of all) {
      const val = s.latest_valuation;
      if (val) {
        const midpoint = (val.estimated_value_min + val.estimated_value_max) / 2;
        totalInDisplayCurrency += convertCurrency(midpoint, val.currency || 'USD', currency);
      }
    }
    return {
      recentCoins: all.slice(0, 5),
      totalPortfolioDisplay: totalInDisplayCurrency,
    };
  }, [specimens, currency]);

  const totalSpecimens = statistics?.totalSpecimens ?? 0;
  const uniqueCoinTypes = statistics?.uniqueCoinTypes ?? 0;
  const totalCountries = statistics?.countriesRepresented ?? 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={loadSpecimens}
          tintColor={colors.primary}
        />
      }
    >
      {/* Welcome Banner */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Cabinet of Coins</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            Numismatic Vault & Archival Record
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.analyticsButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => router.push('/analytics')}
        >
          <Ionicons name="bar-chart-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Primary Collection Statistics */}
      <View style={styles.statsGrid}>
        <View style={styles.statsRow}>
          <StatCard
            label="Coins Owned"
            value={totalSpecimens}
            subtitle={totalSpecimens === 1 ? '1 physical specimen' : `${totalSpecimens} physical specimens`}
            icon={<Ionicons name="layers" size={16} color={colors.primary} />}
          />
          <StatCard
            label="Unique Types"
            value={uniqueCoinTypes}
            subtitle={uniqueCoinTypes === 1 ? '1 classification' : `${uniqueCoinTypes} classifications`}
            icon={<Ionicons name="ribbon-outline" size={16} color={colors.info} />}
            accentColor={colors.info}
          />
        </View>
        <View style={styles.statsRow}>
          <StatCard
            label="Portfolio Value"
            value={formatPrice(totalPortfolioDisplay)}
            subtitle={`Est. midpoint (${currency})`}
            icon={<Ionicons name="trending-up" size={16} color={colors.success} />}
            accentColor={colors.success}
          />
          <StatCard
            label="Countries"
            value={totalCountries}
            subtitle="Origins represented"
            icon={<Ionicons name="globe-outline" size={16} color={colors.primary} />}
          />
        </View>
      </View>

      {/* Quick Actions Row */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
      </View>
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => router.push('/(tabs)/scan')}
          activeOpacity={0.75}
        >
          <View style={[styles.actionIcon, { backgroundColor: colors.primaryMuted }]}>
            <Ionicons name="camera" size={22} color={colors.primary} />
          </View>
          <Text style={[styles.actionText, { color: colors.text }]}>Scan Coin</Text>
          <Text style={[styles.actionSubtext, { color: colors.textMuted }]}>AI Vision Attribution</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => router.push('/specimen/new')}
          activeOpacity={0.75}
        >
          <View style={[styles.actionIcon, { backgroundColor: colors.infoMuted }]}>
            <Ionicons name="add-circle-outline" size={22} color={colors.info} />
          </View>
          <Text style={[styles.actionText, { color: colors.text }]}>Add Manual</Text>
          <Text style={[styles.actionSubtext, { color: colors.textMuted }]}>Direct Specimen Entry</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => router.push('/analytics')}
          activeOpacity={0.75}
        >
          <View style={[styles.actionIcon, { backgroundColor: colors.successMuted }]}>
            <Ionicons name="pie-chart-outline" size={22} color={colors.success} />
          </View>
          <Text style={[styles.actionText, { color: colors.text }]}>Analytics</Text>
          <Text style={[styles.actionSubtext, { color: colors.textMuted }]}>Deep Breakdown</Text>
        </TouchableOpacity>
      </View>

      {/* Empty State or Insights + Recent */}
      {totalSpecimens === 0 ? (
        <Card style={styles.emptyCard} variant="goldAccent">
          <Ionicons name="shield-checkmark-outline" size={48} color={colors.primary} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Your Numismatic Journey Begins Here
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            Photograph a physical coin with the scanner to attribute its denomination, ruler, mint, and metal composition, or browse the Discover catalog to log coins you own.
          </Text>
          <View style={styles.emptyActions}>
            <Button
              title="Scan First Coin"
              icon={<Ionicons name="scan" size={18} color="#101214" />}
              onPress={() => router.push('/(tabs)/scan')}
              style={{ flex: 1, marginRight: Spacing.sm }}
            />
            <Button
              title="Add Manually"
              variant="outline"
              onPress={() => router.push('/specimen/new')}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ) : (
        <>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Collection Insights</Text>
          </View>
          <Card style={styles.insightCard} variant="surface">
            <View style={styles.insightRow}>
              <View style={styles.insightItem}>
                <Text style={[styles.insightLabel, { color: colors.textMuted }]}>TOP COUNTRY</Text>
                <Text style={[styles.insightValue, { color: colors.primary }]}>
                  {statistics?.mostRepresentedCountry || 'None'}
                </Text>
              </View>
              <View style={[styles.insightDivider, { backgroundColor: colors.border }]} />
              <View style={styles.insightItem}>
                <Text style={[styles.insightLabel, { color: colors.textMuted }]}>COMMON DENOMINATION</Text>
                <Text style={[styles.insightValue, { color: colors.primary }]}>
                  {statistics?.mostCommonDenomination || 'None'}
                </Text>
              </View>
            </View>

            {statistics?.metalDistribution && statistics.metalDistribution.length > 0 && (
              <View style={[styles.distributionContainer, { borderTopColor: colors.border }]}>
                <Text style={[styles.distributionHeader, { color: colors.textSecondary }]}>
                  Metal Composition
                </Text>
                <View style={styles.barWrapper}>
                  {statistics.metalDistribution.slice(0, 4).map((m, idx) => (
                    <View key={idx} style={styles.barItem}>
                      <View style={styles.barInfo}>
                        <Text style={[styles.barLabel, { color: colors.text }]}>{m.metal}</Text>
                        <Text style={[styles.barPercent, { color: colors.textMuted }]}>
                          {m.percentage}% ({m.count})
                        </Text>
                      </View>
                      <View style={[styles.barBackground, { backgroundColor: colors.surfaceHighlight }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${Math.max(5, m.percentage)}%`,
                              backgroundColor:
                                idx === 0
                                  ? colors.gold
                                  : idx === 1
                                  ? colors.silver
                                  : idx === 2
                                  ? colors.copper
                                  : colors.info,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </Card>

          <View style={[styles.sectionHeader, { marginTop: Spacing.lg }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recently Added Specimens</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/collection')}>
              <Text style={[styles.seeAllText, { color: colors.primary }]}>
                View All ({totalSpecimens})
              </Text>
            </TouchableOpacity>
          </View>

          {recentCoins.map((specimen) => {
            const ct = specimen.coin_type;
            const val = specimen.latest_valuation;
            const valMidpoint = val ? (val.estimated_value_min + val.estimated_value_max) / 2 : null;
            return (
              <Card
                key={specimen.id}
                style={styles.recentItem}
                onPress={() => router.push(`/specimen/${specimen.id}`)}
              >
                <CoinAvatar
                  obverseUri={specimen.obverse_image_path}
                  reverseUri={specimen.reverse_image_path}
                  metal={ct?.metal}
                  denomination={ct?.denomination}
                  year={ct?.year_start}
                  size={58}
                />
                <View style={styles.recentDetails}>
                  <Text style={[styles.recentTitle, { color: colors.text }]} numberOfLines={1}>
                    {specimen.custom_name || `${ct?.country} ${ct?.denomination}`}
                  </Text>
                  <Text style={[styles.recentMeta, { color: colors.textSecondary }]}>
                    {ct?.country} •{' '}
                    {ct?.year_start
                      ? ct.year_start > 0
                        ? ct.year_start
                        : `${Math.abs(ct.year_start)} BCE`
                      : 'Undated'}
                  </Text>
                  <View style={styles.recentBadges}>
                    {ct?.metal ? (
                      <Badge
                        label={ct.metal}
                        variant={
                          ct.metal.toLowerCase().includes('gold')
                            ? 'gold'
                            : ct.metal.toLowerCase().includes('silver')
                            ? 'silver'
                            : 'default'
                        }
                        size="sm"
                        style={{ marginRight: 6 }}
                      />
                    ) : null}
                    {specimen.user_grade ? (
                      <Badge label={specimen.user_grade} variant="success" size="sm" />
                    ) : null}
                  </View>
                </View>
                <View style={styles.recentValuation}>
                  <Text style={[styles.recentValText, { color: colors.primary }]}>
                    {valMidpoint !== null
                      ? formatPrice(valMidpoint, val?.currency)
                      : specimen.acquisition_price !== null
                      ? formatPrice(specimen.acquisition_price, specimen.acquisition_currency)
                      : '—'}
                  </Text>
                  <Text style={[styles.recentValLabel, { color: colors.textMuted }]}>
                    {valMidpoint !== null ? 'EST. VALUE' : 'COST'}
                  </Text>
                </View>
              </Card>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  headerTitle: { ...Typography.header },
  headerSubtitle: { ...Typography.caption, marginTop: 2 },
  analyticsButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsGrid: { marginBottom: Spacing.md },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  sectionTitle: { ...Typography.subtitle, fontWeight: '700' },
  seeAllText: { ...Typography.caption, fontWeight: '600' },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  actionCard: {
    flex: 1,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.sm + 2,
    alignItems: 'center',
  },
  actionIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  actionText: { ...Typography.caption, fontWeight: '700' },
  actionSubtext: { ...Typography.micro, marginTop: 1, textAlign: 'center' },
  emptyCard: {
    alignItems: 'center',
    padding: Spacing.xl,
    marginTop: Spacing.sm,
  },
  emptyTitle: { ...Typography.title, marginTop: Spacing.md, textAlign: 'center' },
  emptyDesc: {
    ...Typography.body,
    textAlign: 'center',
    marginTop: Spacing.xs,
    marginBottom: Spacing.lg,
    lineHeight: 20,
  },
  emptyActions: { flexDirection: 'row', width: '100%' },
  insightCard: { padding: Spacing.md },
  insightRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: Spacing.sm,
  },
  insightItem: { flex: 1, alignItems: 'center' },
  insightLabel: { ...Typography.micro, letterSpacing: 0.6 },
  insightValue: { ...Typography.subtitle, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  insightDivider: { width: 1, height: '100%' },
  distributionContainer: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
  },
  distributionHeader: { ...Typography.caption, fontWeight: '600', marginBottom: Spacing.xs },
  barWrapper: { gap: 6 },
  barItem: { marginVertical: 2 },
  barInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  barLabel: { ...Typography.caption },
  barPercent: { ...Typography.micro },
  barBackground: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    padding: Spacing.sm + 2,
  },
  recentDetails: { flex: 1, marginLeft: Spacing.md },
  recentTitle: { ...Typography.subtitle, fontSize: 15 },
  recentMeta: { ...Typography.caption, marginTop: 1 },
  recentBadges: { flexDirection: 'row', marginTop: 4 },
  recentValuation: { alignItems: 'flex-end', marginLeft: Spacing.sm },
  recentValText: { ...Typography.subtitle, fontWeight: '700' },
  recentValLabel: { ...Typography.micro, marginTop: 1 },
});

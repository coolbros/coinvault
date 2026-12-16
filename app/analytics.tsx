import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, useThemeColors } from '../src/constants/theme';
import { useCollectionStore } from '../src/stores/collectionStore';
import { useSettingsStore, convertCurrency } from '../src/stores/settingsStore';
import { Card } from '../src/components/Card';
import { StatCard } from '../src/components/StatCard';
import { specimenRepository } from '../src/db/repositories/specimenRepository';

export default function AnalyticsScreen() {
  const colors = useThemeColors();
  const { specimens, statistics, refreshStatistics, loadSpecimens, isLoading } = useCollectionStore();
  const currency = useSettingsStore((s) => s.currency);
  const formatPrice = useSettingsStore((s) => s.formatPrice);

  useEffect(() => {
    loadSpecimens();
    refreshStatistics();
  }, [loadSpecimens, refreshStatistics]);

  // Normalize all valuation midpoints and acquisition costs into display currency
  const { totalCost, totalVal } = useMemo(() => {
    const all = specimenRepository.list();
    let costSum = 0;
    let valSum = 0;
    for (const s of all) {
      if (s.acquisition_price !== null && s.acquisition_price !== undefined) {
        costSum += convertCurrency(
          s.acquisition_price,
          s.acquisition_currency || 'USD',
          currency
        );
      }
      if (s.latest_valuation) {
        const mid =
          (s.latest_valuation.estimated_value_min + s.latest_valuation.estimated_value_max) / 2;
        valSum += convertCurrency(mid, s.latest_valuation.currency || 'USD', currency);
      }
    }
    return { totalCost: costSum, totalVal: valSum };
  }, [specimens, currency]);

  const gainAmount = totalVal - totalCost;
  const gainPercent = totalCost > 0 ? Math.round((gainAmount / totalCost) * 100) : 0;
  const isGainPositive = gainAmount >= 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={() => {
            loadSpecimens();
            refreshStatistics();
          }}
          tintColor={colors.primary}
        />
      }
    >
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
        FINANCIAL VALUATION & APPRECIATION ({currency})
      </Text>
      <View style={styles.statsRow}>
        <StatCard
          label="Estimated Value"
          value={formatPrice(totalVal)}
          subtitle="Fair market midpoint"
          icon={<Ionicons name="trending-up" size={16} color={colors.success} />}
          accentColor={colors.success}
        />
        <StatCard
          label="Acquisition Cost"
          value={formatPrice(totalCost)}
          subtitle="Total invested capital"
          icon={<Ionicons name="wallet-outline" size={16} color={colors.primary} />}
        />
      </View>

      <Card style={[styles.roiCard, { borderColor: colors.primaryDark }]} variant="surface">
        <View style={styles.roiRow}>
          <View>
            <Text style={[styles.roiLabel, { color: colors.textMuted }]}>
              UNREALIZED CAPITAL GAIN
            </Text>
            <Text
              style={[
                styles.roiAmount,
                { color: isGainPositive ? colors.success : colors.danger },
              ]}
            >
              {isGainPositive ? '+' : ''}
              {formatPrice(gainAmount)} ({isGainPositive ? '+' : ''}
              {gainPercent}%)
            </Text>
          </View>
          <View
            style={[
              styles.roiBadge,
              {
                backgroundColor: isGainPositive
                  ? colors.successMuted
                  : colors.dangerMuted,
              },
            ]}
          >
            <Ionicons
              name={isGainPositive ? 'arrow-up' : 'arrow-down'}
              size={20}
              color={isGainPositive ? colors.success : colors.danger}
            />
          </View>
        </View>
      </Card>

      <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginTop: Spacing.lg }]}>
        GEOGRAPHIC COLLECTION COVERAGE
      </Text>
      <Card style={styles.sectionCard} variant="surface">
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardHeaderText, { color: colors.primary }]}>
            {statistics?.countriesRepresented || 0} Sovereign Origins Represented
          </Text>
        </View>

        {statistics?.countryDistribution && statistics.countryDistribution.length > 0 ? (
          <View style={styles.barsList}>
            {statistics.countryDistribution.map((item, idx) => (
              <View key={idx} style={styles.barItem}>
                <View style={styles.barHeader}>
                  <Text style={[styles.barTitle, { color: colors.text }]}>{item.country}</Text>
                  <Text style={[styles.barValue, { color: colors.textSecondary }]}>
                    {item.percentage}% ({item.count})
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: colors.elevated }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.max(4, item.percentage)}%`,
                        backgroundColor: idx === 0 ? colors.primary : colors.secondary,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            No country data available.
          </Text>
        )}
      </Card>

      <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginTop: Spacing.lg }]}>
        METALLURGIC COMPOSITION
      </Text>
      <Card style={styles.sectionCard} variant="surface">
        {statistics?.metalDistribution && statistics.metalDistribution.length > 0 ? (
          <View style={styles.barsList}>
            {statistics.metalDistribution.map((item, idx) => {
              const m = item.metal.toLowerCase();
              const barColor = m.includes('gold')
                ? colors.gold
                : m.includes('silver')
                ? colors.silver
                : m.includes('bronze')
                ? colors.bronze
                : m.includes('copper')
                ? colors.copper
                : colors.nickel;

              return (
                <View key={idx} style={styles.barItem}>
                  <View style={styles.barHeader}>
                    <Text style={[styles.barTitle, { color: colors.text }]}>{item.metal}</Text>
                    <Text style={[styles.barValue, { color: colors.textSecondary }]}>
                      {item.percentage}% ({item.count})
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: colors.elevated }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${Math.max(4, item.percentage)}%`,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            No metal data available.
          </Text>
        )}
      </Card>

      <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginTop: Spacing.lg }]}>
        HISTORICAL EPOCHS & PERIODS
      </Text>
      <Card style={styles.sectionCard} variant="surface">
        {statistics?.periodDistribution && statistics.periodDistribution.length > 0 ? (
          <View style={styles.barsList}>
            {statistics.periodDistribution.map((item, idx) => (
              <View key={idx} style={styles.barItem}>
                <View style={styles.barHeader}>
                  <Text style={[styles.barTitle, { color: colors.text }]}>{item.period}</Text>
                  <Text style={[styles.barValue, { color: colors.textSecondary }]}>
                    {item.percentage}% ({item.count})
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: colors.elevated }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.max(4, item.percentage)}%`,
                        backgroundColor: colors.info,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            No historical period data available.
          </Text>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  sectionTitle: { ...Typography.micro, letterSpacing: 0.8, marginBottom: Spacing.xs, marginLeft: 4 },
  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  roiCard: { padding: Spacing.md },
  roiRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  roiLabel: { ...Typography.micro, letterSpacing: 0.6 },
  roiAmount: { ...Typography.title, fontWeight: '700', marginTop: 4 },
  roiBadge: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  sectionCard: { padding: Spacing.md, marginBottom: Spacing.sm },
  cardHeaderRow: { marginBottom: Spacing.sm },
  cardHeaderText: { ...Typography.caption, fontWeight: '600' },
  barsList: { gap: Spacing.sm },
  barItem: { marginVertical: 2 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  barTitle: { ...Typography.caption },
  barValue: { ...Typography.micro },
  barTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  emptyText: { ...Typography.caption, textAlign: 'center', paddingVertical: Spacing.md },
});

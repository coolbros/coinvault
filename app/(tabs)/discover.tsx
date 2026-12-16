import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import { coinTypeRepository } from '../../src/db/repositories/coinTypeRepository';
import { specimenRepository } from '../../src/db/repositories/specimenRepository';
import { CoinType } from '../../src/db/schema';
import { SearchBar } from '../../src/components/SearchBar';
import { Card } from '../../src/components/Card';
import { Badge } from '../../src/components/Badge';
import { CoinAvatar } from '../../src/components/CoinAvatar';

export default function DiscoverScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const [selectedMetal, setSelectedMetal] = useState<string | null>(null);
  const [coinTypes, setCoinTypes] = useState<CoinType[]>([]);
  const [ownedCounts, setOwnedCounts] = useState<Record<string, number>>({});

  const allReferenceTypes = useMemo(
    () => coinTypeRepository.listAll({ isReferenceOnly: true }),
    []
  );

  const periods = useMemo(() => {
    const set = new Set<string>();
    for (const ct of allReferenceTypes) {
      if (ct.historical_period) set.add(ct.historical_period);
    }
    return ['All Eras', ...Array.from(set)];
  }, [allReferenceTypes]);

  const metals = ['All Metals', 'Gold', 'Silver', 'Nickel', 'Copper', 'Bronze'];

  const refreshOwnedCounts = useCallback(() => {
    const allSpecimens = specimenRepository.list();
    const counts: Record<string, number> = {};
    for (const s of allSpecimens) {
      counts[s.coin_type_id] = (counts[s.coin_type_id] || 0) + 1;
    }
    setOwnedCounts(counts);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshOwnedCounts();
    }, [refreshOwnedCounts])
  );

  useEffect(() => {
    let list: CoinType[] = searchQuery.trim()
      ? coinTypeRepository.search(searchQuery.trim())
      : allReferenceTypes;

    if (selectedPeriod && selectedPeriod !== 'All Eras') {
      list = list.filter((c) =>
        (c.historical_period || '').toLowerCase().includes(selectedPeriod.toLowerCase())
      );
    }

    if (selectedMetal && selectedMetal !== 'All Metals') {
      list = list.filter((c) =>
        (c.metal || '').toLowerCase().includes(selectedMetal.toLowerCase())
      );
    }

    setCoinTypes(list);
  }, [searchQuery, selectedPeriod, selectedMetal, allReferenceTypes]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.searchHeader, { borderBottomColor: colors.border }]}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Explore Greek, Roman, British, Indian, US coinage..."
        />
      </View>

      <View style={[styles.filtersRibbon, { borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.ribbonContent}
        >
          {periods.map((p) => {
            const isSelected = (selectedPeriod === null && p === 'All Eras') || selectedPeriod === p;
            return (
              <TouchableOpacity
                key={p}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isSelected ? colors.primaryDark : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedPeriod(p === 'All Eras' ? null : p)}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {p}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={[styles.filtersRibbon, { paddingTop: 0, borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.ribbonContent}
        >
          {metals.map((m) => {
            const isSelected = (selectedMetal === null && m === 'All Metals') || selectedMetal === m;
            return (
              <TouchableOpacity
                key={m}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isSelected ? colors.primaryDark : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedMetal(m === 'All Metals' ? null : m)}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {m}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={coinTypes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.catalogList}
        renderItem={({ item }) => {
          const owned = ownedCounts[item.id] || 0;
          return (
            <Card
              style={styles.catalogCard}
              variant="surface"
              onPress={() => router.push(`/coin-type/${item.id}`)}
            >
              <CoinAvatar
                metal={item.metal}
                denomination={item.denomination}
                year={item.year_start}
                size={60}
              />

              <View style={styles.catalogDetails}>
                <View style={styles.catalogTitleRow}>
                  <Text style={[styles.catalogDenom, { color: colors.text }]} numberOfLines={1}>
                    {item.denomination}
                  </Text>
                  <Badge
                    label={item.metal || 'Coin'}
                    variant={
                      item.metal?.toLowerCase().includes('gold')
                        ? 'gold'
                        : item.metal?.toLowerCase().includes('silver')
                        ? 'silver'
                        : 'default'
                    }
                    size="sm"
                  />
                </View>

                <Text style={[styles.catalogCountryEra, { color: colors.primary }]}>
                  {item.country} •{' '}
                  {item.year_start
                    ? item.year_start > 0
                      ? item.year_start
                      : `${Math.abs(item.year_start)} BCE`
                    : 'Undated'}
                </Text>

                <Text style={[styles.catalogSeries, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.coin_series || item.historical_period || 'World Numismatic Reference'}
                </Text>

                <View style={styles.refRow}>
                  {item.catalog_references.slice(0, 2).map((ref, idx) => (
                    <Text
                      key={idx}
                      style={[
                        styles.catalogRefTag,
                        { color: colors.textMuted, backgroundColor: colors.elevated },
                      ]}
                    >
                      {ref}
                    </Text>
                  ))}
                  {owned > 0 && (
                    <Badge label={`${owned} Owned`} variant="success" size="sm" />
                  )}
                </View>
              </View>

              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Card>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="search" size={48} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Coin Types Found</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Try searching with a different country, era, or metal composition.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchHeader: { padding: Spacing.md, borderBottomWidth: 1 },
  filtersRibbon: { paddingVertical: Spacing.xs, borderBottomWidth: 1 },
  ribbonContent: { paddingHorizontal: Spacing.md, gap: 8 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  filterPillText: { ...Typography.caption, fontWeight: '600' },
  catalogList: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  catalogCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm + 2,
    marginBottom: Spacing.sm,
  },
  catalogDetails: { flex: 1, marginLeft: Spacing.md, marginRight: Spacing.xs },
  catalogTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catalogDenom: { ...Typography.subtitle, fontWeight: '700', flex: 1, marginRight: 6 },
  catalogCountryEra: { ...Typography.caption, marginTop: 2 },
  catalogSeries: { ...Typography.micro, marginTop: 2 },
  refRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  catalogRefTag: { ...Typography.micro, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3 },
  emptyContainer: { alignItems: 'center', paddingVertical: Spacing.xxl },
  emptyTitle: { ...Typography.title, marginTop: Spacing.md },
  emptySub: { ...Typography.body, textAlign: 'center', marginTop: Spacing.xs },
});

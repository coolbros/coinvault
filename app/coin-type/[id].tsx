import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import { coinTypeRepository } from '../../src/db/repositories/coinTypeRepository';
import { specimenRepository } from '../../src/db/repositories/specimenRepository';
import { CoinType, Specimen } from '../../src/db/schema';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { specimenIngestionService } from '../../src/services/specimen/specimenIngestionService';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { Badge } from '../../src/components/Badge';
import { CoinAvatar } from '../../src/components/CoinAvatar';
import { GradePicker } from '../../src/components/GradePicker';

export default function CoinTypeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useThemeColors();

  const [coinType, setCoinType] = useState<CoinType | null>(null);
  const [ownedSpecimens, setOwnedSpecimens] = useState<Specimen[]>([]);

  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newGrade, setNewGrade] = useState('AU50');
  const [newPrice, setNewPrice] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadSpecimens = useCollectionStore((s) => s.loadSpecimens);
  const currency = useSettingsStore((s) => s.currency);
  const currencySymbol = useSettingsStore((s) => s.currencySymbol);
  const formatPrice = useSettingsStore((s) => s.formatPrice);
  const formatWeight = useSettingsStore((s) => s.formatWeight);
  const formatDiameter = useSettingsStore((s) => s.formatDiameter);

  const refreshData = useCallback(() => {
    if (!id) return;
    const ct = coinTypeRepository.getById(id);
    setCoinType(ct);
    const specimens = specimenRepository.list().filter((s) => s.coin_type_id === id);
    setOwnedSpecimens(specimens);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      refreshData();
    }, [refreshData])
  );

  if (!coinType) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Coin classification not found.
        </Text>
      </View>
    );
  }

  const handleConfirmAddSpecimen = async () => {
    setIsSaving(true);
    try {
      const priceNum = newPrice.trim() ? parseFloat(newPrice.trim()) : null;
      const spec = await specimenIngestionService.ingest({
        coinTypeId: coinType.id,
        coinType: {
          country: coinType.country,
          denomination: coinType.denomination,
          year_start: coinType.year_start,
          year_end: coinType.year_end,
          metal: coinType.metal,
          weight_g: coinType.weight_g,
          diameter_mm: coinType.diameter_mm,
        },
        specimen: {
          custom_name: `${coinType.country} ${coinType.denomination} (${
            coinType.year_start
              ? coinType.year_start > 0
                ? coinType.year_start
                : `${Math.abs(coinType.year_start)} BCE`
              : 'Undated'
          })`,
          user_grade: newGrade.trim() || 'AU50',
          acquisition_date: new Date().toISOString().split('T')[0],
          acquisition_price: Number.isFinite(priceNum) ? priceNum : null,
          acquisition_currency: currency,
          acquisition_source: 'Added from Reference Catalog',
          notes: newNotes.trim() || null,
        },
        runGrading: true,
        runValuation: true,
      });

      setAddModalVisible(false);
      setNewPrice('');
      setNewNotes('');
      loadSpecimens();
      refreshData();
      router.push(`/specimen/${spec.id}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Card style={styles.headerCard} variant="surface">
        <View style={styles.avatarRow}>
          <CoinAvatar
            metal={coinType.metal}
            denomination={coinType.denomination}
            year={coinType.year_start}
            size={88}
          />
          <View style={styles.headerInfo}>
            <Text style={[styles.titleText, { color: colors.text }]}>{coinType.denomination}</Text>
            <Text style={[styles.subtitleText, { color: colors.primary }]}>
              {coinType.country} •{' '}
              {coinType.year_start
                ? coinType.year_start > 0
                  ? coinType.year_start
                  : `${Math.abs(coinType.year_start)} BCE`
                : 'Undated'}
            </Text>
            <View style={styles.badgeRow}>
              {coinType.metal ? (
                <Badge
                  label={coinType.metal}
                  variant={
                    coinType.metal.toLowerCase().includes('gold')
                      ? 'gold'
                      : coinType.metal.toLowerCase().includes('silver')
                      ? 'silver'
                      : 'default'
                  }
                  size="sm"
                  style={{ marginRight: 6 }}
                />
              ) : null}
              <Badge
                label={coinType.is_reference_type === 1 ? 'Reference Standard' : 'Custom Classification'}
                variant="default"
                size="sm"
              />
            </View>
          </View>
        </View>

        <Button
          title="Add Physical Specimen to My Vault"
          icon={<Ionicons name="add" size={18} color="#101214" />}
          onPress={() => setAddModalVisible(true)}
          style={{ marginTop: Spacing.md }}
        />
      </Card>

      <Card style={styles.sectionCard} variant="surface">
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>TECHNICAL SPECIFICATIONS</Text>
        <View style={styles.specGrid}>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Series</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>
              {coinType.coin_series || 'Standard Issue'}
            </Text>
          </View>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Historical Period</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>
              {coinType.historical_period || 'Historical'}
            </Text>
          </View>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Ruler / Authority</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>
              {coinType.ruler || 'Sovereign Authority'}
            </Text>
          </View>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Mint</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>
              {coinType.mint || 'Imperial / State Mint'}
            </Text>
          </View>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Standard Weight</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>
              {coinType.weight_g ? formatWeight(coinType.weight_g) : 'Variable'}
            </Text>
          </View>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Standard Diameter</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>
              {coinType.diameter_mm ? formatDiameter(coinType.diameter_mm) : 'Variable'}
            </Text>
          </View>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Edge</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>
              {coinType.edge_type || 'Reeded / Lettered'}
            </Text>
          </View>
          <View style={styles.specItem}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Shape</Text>
            <Text style={[styles.specVal, { color: colors.text }]}>{coinType.shape || 'Round'}</Text>
          </View>
        </View>

        {coinType.catalog_references.length > 0 && (
          <View style={[styles.catalogBox, { borderTopColor: colors.border }]}>
            <Text style={[styles.specLabel, { color: colors.textMuted }]}>Catalog References</Text>
            <View style={styles.chipsRow}>
              {coinType.catalog_references.map((c, idx) => (
                <Badge key={idx} label={c} variant="gold" size="sm" style={{ marginRight: 6 }} />
              ))}
            </View>
          </View>
        )}
      </Card>

      <Card style={styles.sectionCard} variant="surface">
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          DESIGN MOTIFS & INSCRIPTIONS
        </Text>
        <View style={[styles.motifItem, { backgroundColor: colors.elevated }]}>
          <Text style={[styles.motifHeader, { color: colors.primary }]}>OBVERSE DESIGN</Text>
          <Text style={[styles.motifBody, { color: colors.textSecondary }]}>
            {coinType.obverse_description ||
              'Design features central portrait or state emblem with surrounding titular legend.'}
          </Text>
        </View>

        <View style={[styles.motifItem, { backgroundColor: colors.elevated, marginTop: Spacing.sm }]}>
          <Text style={[styles.motifHeader, { color: colors.primary }]}>REVERSE DESIGN</Text>
          <Text style={[styles.motifBody, { color: colors.textSecondary }]}>
            {coinType.reverse_description ||
              'Design features denomination value, issuing heraldry, and mint date.'}
          </Text>
        </View>
      </Card>

      <View style={styles.ownedHeaderRow}>
        <Text style={[styles.ownedTitle, { color: colors.text }]}>
          Physical Specimens in Your Cabinet ({ownedSpecimens.length})
        </Text>
      </View>

      {ownedSpecimens.length > 0 ? (
        ownedSpecimens.map((s) => {
          const val = s.latest_valuation;
          const mid = val ? (val.estimated_value_min + val.estimated_value_max) / 2 : null;
          return (
            <Card
              key={s.id}
              style={styles.specimenCard}
              onPress={() => router.push(`/specimen/${s.id}`)}
            >
              <CoinAvatar
                obverseUri={s.obverse_image_path}
                reverseUri={s.reverse_image_path}
                metal={coinType.metal}
                denomination={coinType.denomination}
                year={coinType.year_start}
                size={50}
              />
              <View style={styles.specimenDetails}>
                <Text style={[styles.specimenName, { color: colors.text }]}>
                  {s.custom_name || 'Specimen'}
                </Text>
                <Text style={[styles.specimenGrade, { color: colors.textSecondary }]}>
                  Grade: {s.user_grade || 'Unassessed'} • {s.acquisition_source || 'Collection'}
                </Text>
              </View>
              <Text style={[styles.specimenPrice, { color: colors.primary }]}>
                {mid !== null
                  ? formatPrice(mid, val?.currency)
                  : s.acquisition_price !== null
                  ? formatPrice(s.acquisition_price, s.acquisition_currency)
                  : '—'}
              </Text>
            </Card>
          );
        })
      ) : (
        <Card style={styles.emptyOwnedCard} variant="elevated">
          <Ionicons name="file-tray-outline" size={28} color={colors.textMuted} />
          <Text style={[styles.emptyOwnedText, { color: colors.textMuted }]}>
            You do not currently own any physical specimens of this coin type.
          </Text>
        </Card>
      )}

      {/* Cross-platform Add Specimen Modal */}
      <Modal
        visible={addModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Add {coinType.country} {coinType.denomination}
              </Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <GradePicker value={newGrade} onChange={setNewGrade} />

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
              PURCHASE PRICE ({currencySymbol}) — OPTIONAL
            </Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={newPrice}
              onChangeText={setNewPrice}
              placeholder="0.00"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.inputLabel, { color: colors.textMuted, marginTop: Spacing.sm }]}>
              PROVENANCE / NOTES — OPTIONAL
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.elevated,
                  borderColor: colors.border,
                  color: colors.text,
                  height: 60,
                  textAlignVertical: 'top',
                },
              ]}
              value={newNotes}
              onChangeText={setNewNotes}
              placeholder="Dealer, mint mark variety, toning..."
              placeholderTextColor={colors.textMuted}
              multiline
            />

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setAddModalVisible(false)}
                style={{ flex: 1, marginRight: Spacing.sm }}
              />
              <Button
                title={isSaving ? 'Saving...' : 'Add Specimen'}
                onPress={handleConfirmAddSpecimen}
                loading={isSaving}
                disabled={isSaving}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { ...Typography.subtitle },
  headerCard: { padding: Spacing.md, marginBottom: Spacing.md },
  avatarRow: { flexDirection: 'row', alignItems: 'center' },
  headerInfo: { flex: 1, marginLeft: Spacing.md },
  titleText: { ...Typography.title },
  subtitleText: { ...Typography.body, marginTop: 2 },
  badgeRow: { flexDirection: 'row', marginTop: Spacing.xs, flexWrap: 'wrap' },
  sectionCard: { padding: Spacing.md, marginBottom: Spacing.md },
  sectionTitle: { ...Typography.micro, letterSpacing: 0.8, marginBottom: Spacing.sm },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  specItem: { width: '50%', marginBottom: Spacing.sm, paddingRight: 8 },
  specLabel: { ...Typography.micro },
  specVal: { ...Typography.caption, fontWeight: '600', marginTop: 2 },
  catalogBox: { marginTop: Spacing.xs, paddingTop: Spacing.xs, borderTopWidth: 0.5 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  motifItem: { padding: Spacing.sm, borderRadius: BorderRadius.md },
  motifHeader: { ...Typography.micro, letterSpacing: 0.6 },
  motifBody: { ...Typography.caption, marginTop: 4, lineHeight: 18 },
  ownedHeaderRow: { marginVertical: Spacing.xs, marginLeft: 4 },
  ownedTitle: { ...Typography.subtitle, fontSize: 15 },
  specimenCard: { flexDirection: 'row', alignItems: 'center', padding: Spacing.sm, marginBottom: Spacing.xs },
  specimenDetails: { flex: 1, marginLeft: Spacing.sm },
  specimenName: { ...Typography.caption, fontWeight: '700' },
  specimenGrade: { ...Typography.micro, marginTop: 2 },
  specimenPrice: { ...Typography.caption, fontWeight: '700' },
  emptyOwnedCard: { alignItems: 'center', padding: Spacing.md, marginVertical: Spacing.xs },
  emptyOwnedText: { ...Typography.caption, textAlign: 'center', marginTop: 6 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: { ...Typography.title, fontWeight: '700' },
  inputLabel: { ...Typography.micro, letterSpacing: 0.6, marginBottom: 4 },
  input: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    fontSize: 14,
  },
  modalActions: { flexDirection: 'row', marginTop: Spacing.lg },
});

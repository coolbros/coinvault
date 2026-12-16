import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { Specimen, ValuationRecord, ConditionAssessment } from '../../src/db/schema';
import { specimenIngestionService } from '../../src/services/specimen/specimenIngestionService';
import { parseSheldonGrade } from '../../src/services/ai/gradingProvider';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { Badge } from '../../src/components/Badge';
import { ActionModal } from '../../src/components/ActionModal';

export default function SpecimenDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useThemeColors();

  const [specimen, setSpecimen] = useState<Specimen | null>(null);
  const [activeSide, setActiveSide] = useState<'obverse' | 'reverse'>('obverse');
  const [activeTab, setActiveTab] = useState<'details' | 'condition' | 'valuation'>('details');
  const [valuationHistory, setValuationHistory] = useState<ValuationRecord[]>([]);
  const [conditionHistory, setConditionHistory] = useState<ConditionAssessment[]>([]);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [duplicateIdModal, setDuplicateIdModal] = useState<string | null>(null);

  const formatPrice = useSettingsStore((s) => s.formatPrice);
  const formatWeight = useSettingsStore((s) => s.formatWeight);
  const formatDiameter = useSettingsStore((s) => s.formatDiameter);
  const toggleFavorite = useCollectionStore((s) => s.toggleFavorite);
  const deleteSpecimen = useCollectionStore((s) => s.deleteSpecimen);
  const duplicateSpecimen = useCollectionStore((s) => s.duplicateSpecimen);
  const getSpecimenById = useCollectionStore((s) => s.getSpecimenById);
  const getSpecimenHistory = useCollectionStore((s) => s.getSpecimenHistory);
  const loadSpecimens = useCollectionStore((s) => s.loadSpecimens);

  const loadData = useCallback(() => {
    if (!id) return;
    const s = getSpecimenById(id);
    setSpecimen(s);
    if (s) {
      const history = getSpecimenHistory(s.id);
      setValuationHistory(history.valuations);
      setConditionHistory(history.conditions);
    }
  }, [id, getSpecimenById, getSpecimenHistory]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  if (!specimen) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Specimen not found.</Text>
        <Button title="Back to Collection" onPress={() => router.replace('/(tabs)/collection')} />
      </View>
    );
  }

  const ct = specimen.coin_type;
  const latestVal = specimen.latest_valuation;
  const latestCond = specimen.latest_condition;
  const displayImageUri =
    activeSide === 'obverse'
      ? specimen.obverse_image_path || specimen.reverse_image_path
      : specimen.reverse_image_path || specimen.obverse_image_path;

  const fallbackGradeInfo = parseSheldonGrade(specimen.user_grade);
  const displayedNumericGrade = latestCond?.numerical_grade_min ?? fallbackGradeInfo.min;

  const handleToggleFavorite = () => {
    toggleFavorite(specimen.id);
    loadData();
  };

  const handleDuplicate = () => {
    const copy = duplicateSpecimen(specimen.id);
    if (copy) {
      setDuplicateIdModal(copy.id);
    }
  };

  const handleRecalculateValuation = async () => {
    setIsRecalculating(true);
    try {
      await specimenIngestionService.recalculateValuation(specimen.id);
      loadSpecimens();
      loadData();
    } finally {
      setIsRecalculating(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Hero Card */}
      <View
        style={[
          styles.heroCard,
          { backgroundColor: colors.surface, borderColor: colors.borderLight },
        ]}
      >
        <View style={styles.photoContainer}>
          {displayImageUri ? (
            <Image source={{ uri: displayImageUri }} style={styles.heroImage} resizeMode="cover" />
          ) : (
            <View style={styles.heroPlaceholder}>
              <Ionicons name="disc-outline" size={80} color={colors.primaryDark} />
              <Text style={[styles.heroPlaceholderText, { color: colors.textMuted }]}>
                No Photograph Available
              </Text>
            </View>
          )}

          {/* Obverse/Reverse Switcher */}
          <View style={[styles.sideSwitcher, { borderColor: colors.border }]}>
            <TouchableOpacity
              style={[
                styles.sideSwitchBtn,
                activeSide === 'obverse' && { backgroundColor: colors.primary },
              ]}
              onPress={() => setActiveSide('obverse')}
            >
              <Text
                style={[
                  styles.sideSwitchText,
                  { color: activeSide === 'obverse' ? '#101214' : colors.textSecondary },
                ]}
              >
                OBVERSE
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sideSwitchBtn,
                activeSide === 'reverse' && { backgroundColor: colors.primary },
              ]}
              onPress={() => setActiveSide('reverse')}
            >
              <Text
                style={[
                  styles.sideSwitchText,
                  { color: activeSide === 'reverse' ? '#101214' : colors.textSecondary },
                ]}
              >
                REVERSE
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.heroFavBtn}
            onPress={handleToggleFavorite}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={specimen.is_favorite === 1 ? 'heart' : 'heart-outline'}
              size={22}
              color={specimen.is_favorite === 1 ? '#E74C3C' : '#FFFFFF'}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.titleContainer}>
          <Text style={[styles.specimenName, { color: colors.text }]}>
            {specimen.custom_name || `${ct?.country} ${ct?.denomination}`}
          </Text>
          <Text style={[styles.specimenCountryEra, { color: colors.textSecondary }]}>
            {ct?.country} •{' '}
            {ct?.year_start
              ? ct.year_start > 0
                ? ct.year_start
                : `${Math.abs(ct.year_start)} BCE`
              : 'Undated'}{' '}
            {ct?.ruler ? `• ${ct.ruler}` : ''}
          </Text>

          <View style={styles.badgeRow}>
            {specimen.user_grade && (
              <Badge label={`Grade: ${specimen.user_grade}`} variant="success" />
            )}
            {ct?.metal && (
              <Badge
                label={ct.metal}
                variant={
                  ct.metal.toLowerCase().includes('gold')
                    ? 'gold'
                    : ct.metal.toLowerCase().includes('silver')
                    ? 'silver'
                    : 'default'
                }
              />
            )}
            {specimen.grading_service && specimen.grading_service !== 'Raw' && (
              <Badge label={`Slab: ${specimen.grading_service}`} variant="warning" />
            )}
            {specimen.tags?.map((tag) => (
              <Badge key={tag.id} label={tag.name} variant="default" />
            ))}
          </View>
        </View>
      </View>

      {/* Tabs Selector */}
      <View
        style={[
          styles.tabsRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {(
          [
            { key: 'details', label: 'Specimen Info' },
            { key: 'condition', label: 'Condition & Grade' },
            { key: 'valuation', label: 'Valuation' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tabBtn,
                isActive && { backgroundColor: colors.elevated },
              ]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: isActive ? colors.primary : colors.textMuted },
                  isActive && { fontWeight: '700' },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* TAB 1: DETAILS */}
      {activeTab === 'details' && (
        <View style={styles.tabContent}>
          <Card
            style={[styles.classificationCard, { borderColor: colors.primaryDark }]}
            variant="surface"
            onPress={() => ct?.id && router.push(`/coin-type/${ct.id}`)}
          >
            <View style={styles.classInfo}>
              <Text style={[styles.classLabel, { color: colors.primary }]}>
                NUMISMATIC CLASSIFICATION
              </Text>
              <Text style={[styles.classTitle, { color: colors.text }]}>
                {ct?.coin_series || `${ct?.country} ${ct?.denomination}`}
              </Text>
              <Text style={[styles.classSub, { color: colors.textSecondary }]}>
                Period: {ct?.historical_period || 'Historical Coinage'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.primary} />
          </Card>

          <Card style={styles.infoCard} variant="surface">
            <Text style={[styles.cardHeader, { color: colors.textMuted }]}>
              PHYSICAL SPECIFICATIONS
            </Text>
            <View style={styles.specGrid}>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Mint</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {ct?.mint || 'Unspecified'}
                </Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Metal</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {ct?.metal || 'Unknown'}
                </Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Diameter</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {formatDiameter(ct?.diameter_mm)}
                </Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Weight</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {formatWeight(ct?.weight_g)}
                </Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Shape</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>{ct?.shape || 'Round'}</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Edge</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {ct?.edge_type || 'Reeded'}
                </Text>
              </View>
            </View>

            {ct?.catalog_references && ct.catalog_references.length > 0 && (
              <View style={[styles.catalogRefRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>
                  Catalog References
                </Text>
                <View style={styles.catalogChips}>
                  {ct.catalog_references.map((ref, idx) => (
                    <Badge key={idx} label={ref} variant="gold" size="sm" style={{ marginRight: 4 }} />
                  ))}
                </View>
              </View>
            )}
          </Card>

          <Card style={styles.infoCard} variant="surface">
            <Text style={[styles.cardHeader, { color: colors.textMuted }]}>
              ACQUISITION & PROVENANCE
            </Text>
            <View style={styles.specGrid}>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Acquisition Date</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {specimen.acquisition_date || 'Not recorded'}
                </Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Purchase Price</Text>
                <Text style={[styles.specVal, { color: colors.primary }]}>
                  {specimen.acquisition_price !== null
                    ? formatPrice(specimen.acquisition_price, specimen.acquisition_currency)
                    : '—'}
                </Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Source</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {specimen.acquisition_source || 'Unknown'}
                </Text>
              </View>
              <View style={styles.specItem}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Seller</Text>
                <Text style={[styles.specVal, { color: colors.text }]}>
                  {specimen.seller || 'Private'}
                </Text>
              </View>
              {specimen.certification_number ? (
                <View style={styles.specItem}>
                  <Text style={[styles.specLabel, { color: colors.textMuted }]}>Slab Cert #</Text>
                  <Text style={[styles.specVal, { color: colors.text }]}>
                    {specimen.certification_number}
                  </Text>
                </View>
              ) : null}
            </View>

            {specimen.notes ? (
              <View style={[styles.notesSection, { borderTopColor: colors.border }]}>
                <Text style={[styles.specLabel, { color: colors.textMuted }]}>Collector Notes</Text>
                <Text style={[styles.notesBody, { color: colors.textSecondary }]}>
                  {specimen.notes}
                </Text>
              </View>
            ) : null}
          </Card>
        </View>
      )}

      {/* TAB 2: CONDITION */}
      {activeTab === 'condition' && (
        <View style={styles.tabContent}>
          <Card style={[styles.noticeCard, { borderLeftColor: colors.primary }]} variant="elevated">
            <Ionicons name="shield-outline" size={18} color={colors.primary} />
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              Advisory Disclaimer: Estimated condition grades are automated or collector-recorded references and do NOT replace certified third-party grading (PCGS / NGC / ANACS).
            </Text>
          </Card>

          <Card style={styles.infoCard} variant="surface">
            <View style={styles.gradeHeaderRow}>
              <View style={{ flex: 1, marginRight: Spacing.sm }}>
                <Text style={[styles.cardHeader, { color: colors.textMuted }]}>
                  ASSESSED CONDITION
                </Text>
                <Text style={[styles.gradeTitle, { color: colors.primary }]}>
                  {specimen.user_grade || latestCond?.estimated_grade || 'Unassessed'}
                </Text>
                <Text style={[styles.gradeSub, { color: colors.textSecondary }]}>
                  {latestCond?.assessment_provider || 'Collector Grading Record'}
                </Text>
              </View>
              <View
                style={[
                  styles.gradeScoreCircle,
                  { backgroundColor: colors.elevated, borderColor: colors.primary },
                ]}
              >
                <Text style={[styles.gradeNumText, { color: colors.primary }]}>
                  {displayedNumericGrade}
                </Text>
                <Text style={[styles.gradeScaleLabel, { color: colors.textMuted }]}>/ 70</Text>
              </View>
            </View>

            {latestCond?.explanation && (
              <Text style={[styles.gradeExplanation, { color: colors.textSecondary }]}>
                {latestCond.explanation}
              </Text>
            )}

            {latestCond?.observations && latestCond.observations.length > 0 && (
              <View style={[styles.obsList, { borderTopColor: colors.border }]}>
                <Text style={[styles.specLabel, { color: colors.textMuted, marginBottom: 6 }]}>
                  CONDITION NOTES & CRITERIA
                </Text>
                {latestCond.observations.map((obs, idx) => (
                  <View key={idx} style={styles.obsItem}>
                    <Badge
                      label={obs.category.toUpperCase()}
                      variant="default"
                      size="sm"
                      style={{ marginRight: 8 }}
                    />
                    <Text style={[styles.obsText, { color: colors.text }]}>{obs.observation}</Text>
                  </View>
                ))}
              </View>
            )}
          </Card>

          {conditionHistory.length > 1 && (
            <Card style={styles.infoCard} variant="surface">
              <Text style={[styles.cardHeader, { color: colors.textMuted }]}>
                CONDITION HISTORY ({conditionHistory.length})
              </Text>
              {conditionHistory.map((ch) => (
                <View key={ch.id} style={[styles.historyRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.historyTitle, { color: colors.text }]}>
                      {ch.estimated_grade} • {ch.assessment_provider}
                    </Text>
                    <Text style={[styles.historyMeta, { color: colors.textMuted }]}>
                      {ch.created_at.split('T')[0]}
                    </Text>
                  </View>
                  <Text style={[styles.historyVal, { color: colors.primary }]}>
                    {ch.numerical_grade_min ? `${ch.numerical_grade_min}/70` : '—'}
                  </Text>
                </View>
              ))}
            </Card>
          )}
        </View>
      )}

      {/* TAB 3: VALUATION */}
      {activeTab === 'valuation' && (
        <View style={styles.tabContent}>
          <Card
            style={[styles.valSummaryCard, { borderColor: colors.primaryDark }]}
            variant="surface"
          >
            <View style={styles.valHeaderRow}>
              <Text style={[styles.cardHeader, { color: colors.textMuted, marginBottom: 0 }]}>
                ESTIMATED FAIR MARKET VALUE
              </Text>
              <Button
                title={isRecalculating ? 'Updating...' : 'Re-value'}
                size="sm"
                variant="outline"
                onPress={handleRecalculateValuation}
                loading={isRecalculating}
                disabled={isRecalculating}
              />
            </View>

            <Text style={[styles.valAmount, { color: colors.primary }]}>
              {latestVal
                ? `${formatPrice(latestVal.estimated_value_min, latestVal.currency)} – ${formatPrice(
                    latestVal.estimated_value_max,
                    latestVal.currency
                  )}`
                : 'Not Yet Valued'}
            </Text>
            <Text style={[styles.valDateText, { color: colors.textMuted }]}>
              Updated: {latestVal?.valuation_date || 'N/A'} • Confidence:{' '}
              {latestVal ? Math.round(latestVal.confidence * 100) : 0}%
            </Text>

            <View style={[styles.valMetricsRow, { borderTopColor: colors.border }]}>
              <View style={styles.valMetric}>
                <Text style={[styles.valMetricLabel, { color: colors.textMuted }]}>
                  INTRINSIC MELT
                </Text>
                <Text style={[styles.valMetricVal, { color: colors.text }]}>
                  {latestVal?.melt_value !== null && latestVal?.melt_value !== undefined
                    ? formatPrice(latestVal.melt_value, latestVal.currency)
                    : ct?.weight_g
                    ? 'Base Metal'
                    : 'Needs Weight'}
                </Text>
              </View>
              <View style={[styles.valDivider, { backgroundColor: colors.border }]} />
              <View style={styles.valMetric}>
                <Text style={[styles.valMetricLabel, { color: colors.textMuted }]}>
                  COLLECTOR PREMIUM
                </Text>
                <Text style={[styles.valMetricVal, { color: colors.primary }]}>
                  {latestVal?.numismatic_premium !== null &&
                  latestVal?.numismatic_premium !== undefined
                    ? formatPrice(latestVal.numismatic_premium, latestVal.currency)
                    : latestVal
                    ? formatPrice(
                        (latestVal.estimated_value_min + latestVal.estimated_value_max) / 2,
                        latestVal.currency
                      )
                    : '—'}
                </Text>
              </View>
              <View style={[styles.valDivider, { backgroundColor: colors.border }]} />
              <View style={styles.valMetric}>
                <Text style={[styles.valMetricLabel, { color: colors.textMuted }]}>BASIS</Text>
                <Text style={[styles.valMetricVal, { color: colors.text }]}>
                  {latestVal?.valuation_type === 'intrinsic_metal' ? 'Bullion Floor' : 'Numismatic'}
                </Text>
              </View>
            </View>
          </Card>

          {valuationHistory.length > 0 && (
            <Card style={styles.infoCard} variant="surface">
              <Text style={[styles.cardHeader, { color: colors.textMuted }]}>
                VALUATION HISTORY ({valuationHistory.length})
              </Text>
              {valuationHistory.map((v) => (
                <View key={v.id} style={[styles.historyRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flex: 1, marginRight: Spacing.sm }}>
                    <Text style={[styles.historyTitle, { color: colors.text }]} numberOfLines={1}>
                      {v.source}
                    </Text>
                    <Text style={[styles.historyMeta, { color: colors.textMuted }]}>
                      {v.valuation_date} • {v.currency}
                    </Text>
                  </View>
                  <Text style={[styles.historyVal, { color: colors.primary }]}>
                    {formatPrice(v.estimated_value_min, v.currency)} –{' '}
                    {formatPrice(v.estimated_value_max, v.currency)}
                  </Text>
                </View>
              ))}
            </Card>
          )}

          <Card style={[styles.noticeCard, { borderLeftColor: colors.primary }]} variant="elevated">
            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              {latestVal?.notes ||
                'Valuations reflect algorithmic estimates using your configured bullion spot prices and grade tier. Dealer buy-back offers are typically 20–30% below retail guide values.'}
            </Text>
          </Card>
        </View>
      )}

      {/* Bottom Actions */}
      <View style={styles.bottomActions}>
        <Button
          title="Edit Details"
          variant="secondary"
          icon={<Ionicons name="create-outline" size={16} color={colors.text} />}
          onPress={() => router.push(`/specimen/edit/${specimen.id}`)}
          style={{ flex: 1, marginRight: Spacing.sm }}
        />
        <Button
          title="Duplicate"
          variant="outline"
          icon={<Ionicons name="copy-outline" size={16} color={colors.primary} />}
          onPress={handleDuplicate}
          style={{ flex: 1, marginRight: Spacing.sm }}
        />
        <Button
          title="Delete"
          variant="danger"
          icon={<Ionicons name="trash-outline" size={16} color="#FFFFFF" />}
          onPress={() => setDeleteModalVisible(true)}
        />
      </View>

      <ActionModal
        visible={deleteModalVisible}
        title="Delete Physical Specimen"
        message={`Delete "${specimen.custom_name || 'this specimen'}"? Associated Coin Type (${ct?.country} ${ct?.denomination}) will remain preserved in the catalog.`}
        onClose={() => setDeleteModalVisible(false)}
        actions={[
          {
            label: 'Delete Specimen',
            variant: 'danger',
            icon: 'trash-outline',
            onPress: () => {
              deleteSpecimen(specimen.id);
              router.replace('/(tabs)/collection');
            },
          },
          { label: 'Cancel', variant: 'cancel', onPress: () => {} },
        ]}
      />

      <ActionModal
        visible={duplicateIdModal !== null}
        title="Specimen Duplicated"
        message="A duplicate physical specimen record has been created."
        onClose={() => setDuplicateIdModal(null)}
        actions={[
          {
            label: 'View Duplicate',
            variant: 'primary',
            onPress: () => {
              if (duplicateIdModal) router.push(`/specimen/${duplicateIdModal}`);
            },
          },
          { label: 'Stay Here', variant: 'cancel', onPress: () => {} },
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  loadingText: { ...Typography.subtitle, marginBottom: Spacing.md },
  heroCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  photoContainer: {
    aspectRatio: 1.15,
    backgroundColor: '#0A0C0D',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  heroImage: { width: '90%', height: '90%', borderRadius: 200 },
  heroPlaceholder: { alignItems: 'center' },
  heroPlaceholderText: { ...Typography.caption, marginTop: Spacing.xs },
  sideSwitcher: {
    position: 'absolute',
    bottom: 12,
    flexDirection: 'row',
    backgroundColor: '#000000B3',
    borderRadius: BorderRadius.full,
    padding: 3,
    borderWidth: 1,
  },
  sideSwitchBtn: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: BorderRadius.full },
  sideSwitchText: { ...Typography.micro, fontWeight: '700' },
  heroFavBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#00000088',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF22',
  },
  titleContainer: { padding: Spacing.md },
  specimenName: { ...Typography.title },
  specimenCountryEra: { ...Typography.body, marginTop: 2 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm },
  tabsRow: {
    flexDirection: 'row',
    borderRadius: BorderRadius.md,
    padding: 4,
    marginBottom: Spacing.md,
    borderWidth: 1,
  },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: BorderRadius.sm },
  tabBtnText: { ...Typography.caption, fontWeight: '600' },
  tabContent: { marginBottom: Spacing.md },
  classificationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  classInfo: { flex: 1 },
  classLabel: { ...Typography.micro, letterSpacing: 0.8 },
  classTitle: { ...Typography.subtitle, marginTop: 2 },
  classSub: { ...Typography.caption, marginTop: 1 },
  infoCard: { padding: Spacing.md, marginBottom: Spacing.md },
  cardHeader: { ...Typography.micro, letterSpacing: 0.8, marginBottom: Spacing.sm },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  specItem: { width: '50%', marginBottom: Spacing.sm, paddingRight: 8 },
  specLabel: { ...Typography.micro },
  specVal: { ...Typography.body, fontWeight: '600', marginTop: 2 },
  catalogRefRow: { marginTop: Spacing.xs, paddingTop: Spacing.xs, borderTopWidth: 0.5 },
  catalogChips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  notesSection: { marginTop: Spacing.sm, paddingTop: Spacing.sm, borderTopWidth: 0.5 },
  notesBody: { ...Typography.body, marginTop: 4, lineHeight: 20 },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm + 2,
    marginBottom: Spacing.md,
    gap: Spacing.xs + 2,
    borderLeftWidth: 3,
  },
  noticeText: { ...Typography.caption, flex: 1, lineHeight: 18 },
  gradeHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gradeTitle: { ...Typography.header },
  gradeSub: { ...Typography.caption, marginTop: 1 },
  gradeScoreCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradeNumText: { ...Typography.title, fontWeight: '700' },
  gradeScaleLabel: { ...Typography.micro },
  gradeExplanation: { ...Typography.body, marginTop: Spacing.sm, lineHeight: 20 },
  obsList: { marginTop: Spacing.md, paddingTop: Spacing.sm, borderTopWidth: 1 },
  obsItem: { flexDirection: 'row', alignItems: 'flex-start', marginVertical: 4 },
  obsText: { ...Typography.caption, flex: 1, lineHeight: 18 },
  valSummaryCard: { padding: Spacing.md, marginBottom: Spacing.md },
  valHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  valAmount: { ...Typography.header, fontSize: 24, fontWeight: '700', marginVertical: 4 },
  valDateText: { ...Typography.caption },
  valMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
  },
  valMetric: { alignItems: 'center', flex: 1 },
  valMetricLabel: { ...Typography.micro, textAlign: 'center' },
  valMetricVal: { ...Typography.caption, fontWeight: '700', marginTop: 2 },
  valDivider: { width: 1, height: '100%' },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
  },
  historyTitle: { ...Typography.caption, fontWeight: '600' },
  historyMeta: { ...Typography.micro, marginTop: 1 },
  historyVal: { ...Typography.caption, fontWeight: '700' },
  bottomActions: { flexDirection: 'row', marginTop: Spacing.sm },
});

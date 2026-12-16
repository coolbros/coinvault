import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TextInput,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import { useScanStore } from '../../src/stores/scanStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { Badge } from '../../src/components/Badge';
import { GradePicker } from '../../src/components/GradePicker';
import { TagSelector } from '../../src/components/TagSelector';
import { ActionModal } from '../../src/components/ActionModal';

function parseOptionalFloat(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = parseFloat(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;
  const num = parseInt(trimmed, 10);
  return Number.isFinite(num) ? num : null;
}

export default function ScanConfirmScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const {
    obverseImageUri,
    reverseImageUri,
    identificationResult,
    editableAttributes,
    usedProviderName,
    updateEditableAttribute,
    selectAlternative,
    confirmAndSaveSpecimen,
    saveAsUnidentifiedSpecimen,
    clearScan,
  } = useScanStore();

  const loadSpecimens = useCollectionStore((s) => s.loadSpecimens);
  const tags = useCollectionStore((s) => s.tags);
  const createTag = useCollectionStore((s) => s.createTag);
  const currencySymbol = useSettingsStore((s) => s.currencySymbol);

  const [yearInput, setYearInput] = useState(
    editableAttributes.year !== null && editableAttributes.year !== undefined
      ? String(editableAttributes.year)
      : ''
  );
  const [weightInput, setWeightInput] = useState(
    editableAttributes.weight_g ? String(editableAttributes.weight_g) : ''
  );
  const [userGrade, setUserGrade] = useState(
    identificationResult?.condition_assessment?.estimated_grade || 'AU50'
  );
  const [purchasePrice, setPurchasePrice] = useState('');
  const [collectorNotes, setCollectorNotes] = useState(
    editableAttributes.numismatic_notes || ''
  );
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [savedSpecimenId, setSavedSpecimenId] = useState<string | null>(null);
  const [errorModal, setErrorModal] = useState<string | null>(null);

  useEffect(() => {
    setYearInput(
      editableAttributes.year !== null && editableAttributes.year !== undefined
        ? String(editableAttributes.year)
        : ''
    );
    if (editableAttributes.weight_g) {
      setWeightInput(String(editableAttributes.weight_g));
    }
  }, [editableAttributes.year, editableAttributes.weight_g]);

  if (!identificationResult || !obverseImageUri) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
          No identification result found.
        </Text>
        <Button title="Back to Scanner" onPress={() => router.replace('/(tabs)/scan')} />
      </View>
    );
  }

  const confidence = identificationResult.confidence;
  const overallConfidencePct = Math.round(confidence.overall * 100);
  const aiCond = identificationResult.condition_assessment;

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const handleConfirm = async () => {
    if (!editableAttributes.country?.trim() || !editableAttributes.denomination?.trim()) {
      setErrorModal('Country and Denomination are required before saving.');
      return;
    }

    setIsSaving(true);
    try {
      const priceNum = parseOptionalFloat(purchasePrice);
      const specimen = await confirmAndSaveSpecimen(
        userGrade.trim() || undefined,
        priceNum ?? undefined,
        collectorNotes.trim() || undefined,
        selectedTagIds
      );

      if (specimen) {
        loadSpecimens();
        setSavedSpecimenId(specimen.id);
      }
    } catch (err: any) {
      setErrorModal(err?.message || 'Failed to save specimen.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Photo Previews */}
      <View style={styles.photoRow}>
        <View
          style={[
            styles.photoCard,
            { borderColor: colors.borderLight, backgroundColor: colors.surface },
          ]}
        >
          <Image source={{ uri: obverseImageUri }} style={styles.previewImage} resizeMode="cover" />
          <View style={[styles.sideBadge, { borderColor: colors.primary }]}>
            <Text style={[styles.sideBadgeText, { color: colors.primaryLight }]}>OBVERSE</Text>
          </View>
        </View>

        {reverseImageUri ? (
          <View
            style={[
              styles.photoCard,
              { borderColor: colors.borderLight, backgroundColor: colors.surface },
            ]}
          >
            <Image source={{ uri: reverseImageUri }} style={styles.previewImage} resizeMode="cover" />
            <View style={[styles.sideBadge, { borderColor: colors.primary }]}>
              <Text style={[styles.sideBadgeText, { color: colors.primaryLight }]}>REVERSE</Text>
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.photoCard,
              styles.missingPhotoCard,
              { borderColor: colors.border, backgroundColor: colors.surface },
            ]}
          >
            <Ionicons name="image-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.missingPhotoText, { color: colors.textMuted }]}>No Reverse</Text>
          </View>
        )}
      </View>

      {/* Attribution Confidence Card */}
      <Card style={styles.confidenceCard} variant="surface">
        <View style={styles.confidenceRow}>
          <View style={{ flex: 1, marginRight: Spacing.sm }}>
            <Text style={[styles.attributionTitle, { color: colors.primary }]}>
              {usedProviderName || 'Attribution Result'}
            </Text>
            <Text style={[styles.attributionSub, { color: colors.textSecondary }]}>
              Review and edit any attributes before preserving to your vault.
            </Text>
          </View>
          <View
            style={[
              styles.confidenceBadge,
              { backgroundColor: colors.elevated, borderColor: colors.primaryDark },
            ]}
          >
            <Text style={[styles.confidenceScore, { color: colors.primary }]}>
              {overallConfidencePct}%
            </Text>
            <Text style={[styles.confidenceLabel, { color: colors.textMuted }]}>CONFIDENCE</Text>
          </View>
        </View>

        <View style={[styles.confChipRow, { borderTopColor: colors.border }]}>
          <Badge label={`Country: ${Math.round((confidence.country || 0.9) * 100)}%`} size="sm" />
          <Badge label={`Denom: ${Math.round((confidence.denomination || 0.9) * 100)}%`} size="sm" />
          <Badge label={`Year: ${Math.round((confidence.year || 0.8) * 100)}%`} size="sm" />
          {confidence.mint !== undefined && (
            <Badge label={`Mint: ${Math.round(confidence.mint * 100)}%`} size="sm" />
          )}
        </View>
      </Card>

      {/* Vision Condition Preview (if Gemini returned real visual condition observations) */}
      {aiCond && (
        <Card style={styles.altCard} variant="elevated">
          <View style={styles.aiCondHeader}>
            <Text style={[styles.altHeader, { color: colors.primary }]}>
              AI VISUAL CONDITION ESTIMATE
            </Text>
            <Badge label={aiCond.estimated_grade} variant="gold" size="sm" />
          </View>
          <Text style={[styles.aiCondSummary, { color: colors.textSecondary }]}>
            {aiCond.summary}
          </Text>
        </Card>
      )}

      {/* Alternative Candidates */}
      {identificationResult.alternative_identifications.length > 0 && (
        <Card style={[styles.altCard, { borderColor: colors.primaryDark }]} variant="elevated">
          <Text style={[styles.altHeader, { color: colors.primary }]}>ALTERNATIVE CANDIDATES</Text>
          {identificationResult.alternative_identifications.map((alt, idx) => (
            <TouchableOpacity
              key={idx}
              style={[styles.altItem, { borderBottomColor: colors.border }]}
              onPress={() => selectAlternative(idx)}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.altTitle, { color: colors.text }]}>{alt.coin_type}</Text>
                <Text style={[styles.altMeta, { color: colors.textMuted }]}>
                  {alt.distinguishing_features}
                </Text>
              </View>
              <Badge label="Apply" variant="gold" size="sm" />
            </TouchableOpacity>
          ))}
        </Card>
      )}

      {/* Editable Numismatic Attributes */}
      <Text style={[styles.formSectionHeader, { color: colors.textSecondary }]}>
        VERIFIED NUMISMATIC ATTRIBUTES
      </Text>
      <Card style={styles.formCard} variant="surface">
        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>COUNTRY OF ORIGIN *</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
            ]}
            value={editableAttributes.country || ''}
            onChangeText={(t) => updateEditableAttribute('country', t)}
          />
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 2, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>DENOMINATION *</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={editableAttributes.denomination || ''}
              onChangeText={(t) => updateEditableAttribute('denomination', t)}
            />
          </View>

          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>YEAR (- BCE)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={yearInput}
              onChangeText={(t) => {
                setYearInput(t);
                updateEditableAttribute('year', parseOptionalInt(t));
              }}
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
            SPECIMEN TITLE / COIN TYPE
          </Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
            ]}
            value={editableAttributes.coin_type || ''}
            onChangeText={(t) => updateEditableAttribute('coin_type', t)}
          />
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>METAL</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={editableAttributes.metal || ''}
              onChangeText={(t) => updateEditableAttribute('metal', t)}
            />
          </View>

          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>WEIGHT (G)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={weightInput}
              onChangeText={(t) => {
                setWeightInput(t);
                updateEditableAttribute('weight_g', parseOptionalFloat(t) ?? null);
              }}
              placeholder="e.g. 11.66"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>MINT / MINT MARK</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={editableAttributes.mint || ''}
              onChangeText={(t) => updateEditableAttribute('mint', t)}
              placeholder="e.g. Bombay, Phila"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>RULER / AUTHORITY</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={editableAttributes.ruler || ''}
              onChangeText={(t) => updateEditableAttribute('ruler', t)}
              placeholder="e.g. George VI"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>CATALOG REFERENCES</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
            ]}
            value={editableAttributes.catalog_references?.join(', ') || ''}
            onChangeText={(t) =>
              updateEditableAttribute(
                'catalog_references',
                t
                  .split(',')
                  .map((x) => x.trim())
                  .filter(Boolean)
              )
            }
            placeholder="e.g. KM# 559, RIC I 207"
            placeholderTextColor={colors.textMuted}
          />
        </View>
      </Card>

      {/* Ownership & Condition */}
      <Text style={[styles.formSectionHeader, { color: colors.textSecondary }]}>
        SPECIMEN OWNERSHIP, GRADE & TAGS
      </Text>
      <Card style={styles.formCard} variant="surface">
        <GradePicker value={userGrade} onChange={setUserGrade} label="COLLECTOR GRADE" />

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
            PURCHASE PRICE ({currencySymbol})
          </Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
            ]}
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
            PERSONAL NOTES / PROVENANCE
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                height: 68,
                textAlignVertical: 'top',
                backgroundColor: colors.elevated,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={collectorNotes}
            onChangeText={setCollectorNotes}
            placeholder="Provenance, seller, auction lot, or personal observations..."
            placeholderTextColor={colors.textMuted}
            multiline
          />
        </View>

        <TagSelector
          availableTags={tags}
          selectedTagIds={selectedTagIds}
          onToggleTag={toggleTag}
          onCreateTag={(name, color) => createTag(name, color)}
        />
      </Card>

      {/* Actions */}
      <View style={styles.actionGroup}>
        <Button
          title={isSaving ? 'Preserving to Vault...' : 'Confirm & Add to Collection'}
          icon={<Ionicons name="checkmark-circle" size={18} color="#101214" />}
          onPress={handleConfirm}
          disabled={isSaving}
          loading={isSaving}
          size="lg"
          style={styles.confirmBtn}
        />

        <Button
          title="Save as Unidentified Specimen"
          variant="outline"
          onPress={async () => {
            const spec = await saveAsUnidentifiedSpecimen(collectorNotes.trim() || undefined);
            if (spec) {
              loadSpecimens();
              router.replace(`/specimen/${spec.id}`);
            }
          }}
          disabled={isSaving}
          style={{ marginTop: Spacing.sm }}
        />

        <Button
          title="Discard & Rescan"
          variant="ghost"
          onPress={() => {
            clearScan();
            router.replace('/(tabs)/scan');
          }}
          disabled={isSaving}
          style={{ marginTop: Spacing.xs }}
        />
      </View>

      <ActionModal
        visible={savedSpecimenId !== null}
        title="Specimen Preserved"
        message={`${editableAttributes.country} ${editableAttributes.denomination} has been added to your vault.`}
        onClose={() => {
          if (savedSpecimenId) router.replace(`/specimen/${savedSpecimenId}`);
        }}
        actions={[
          {
            label: 'View Specimen',
            variant: 'primary',
            onPress: () => {
              if (savedSpecimenId) router.replace(`/specimen/${savedSpecimenId}`);
            },
          },
          {
            label: 'Go to Collection',
            variant: 'secondary',
            onPress: () => router.replace('/(tabs)/collection'),
          },
          {
            label: 'Scan Another Coin',
            variant: 'cancel',
            onPress: () => router.replace('/(tabs)/scan'),
          },
        ]}
      />

      <ActionModal
        visible={errorModal !== null}
        title="Validation Error"
        message={errorModal || undefined}
        onClose={() => setErrorModal(null)}
        actions={[{ label: 'OK', variant: 'primary', onPress: () => {} }]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  emptyText: { ...Typography.subtitle, marginBottom: Spacing.md },
  photoRow: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md },
  photoCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  previewImage: { width: '100%', height: '100%' },
  missingPhotoCard: { justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed' },
  missingPhotoText: { ...Typography.caption, marginTop: 4 },
  sideBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: '#000000B3',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    borderWidth: 0.5,
  },
  sideBadgeText: { fontSize: 9, fontWeight: '700' },
  confidenceCard: { padding: Spacing.md, marginBottom: Spacing.md },
  confidenceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  attributionTitle: { ...Typography.subtitle, fontWeight: '700' },
  attributionSub: { ...Typography.micro, marginTop: 2 },
  confidenceBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  confidenceScore: { ...Typography.title, fontWeight: '700' },
  confidenceLabel: { ...Typography.micro, fontSize: 8 },
  confChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
  },
  aiCondHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  aiCondSummary: { ...Typography.caption, lineHeight: 18 },
  altCard: { padding: Spacing.md, marginBottom: Spacing.md, borderWidth: 1 },
  altHeader: { ...Typography.micro, letterSpacing: 0.8, marginBottom: Spacing.xs, fontWeight: '700' },
  altItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 0.5,
  },
  altTitle: { ...Typography.caption, fontWeight: '600' },
  altMeta: { ...Typography.micro, marginTop: 1 },
  formSectionHeader: {
    ...Typography.micro,
    letterSpacing: 0.8,
    marginBottom: Spacing.xs,
    marginLeft: 4,
  },
  formCard: { padding: Spacing.md, marginBottom: Spacing.md },
  inputGroup: { marginBottom: Spacing.sm },
  rowInputs: { flexDirection: 'row' },
  inputLabel: { ...Typography.micro, letterSpacing: 0.6, marginBottom: 4 },
  input: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    fontSize: 14,
  },
  actionGroup: { marginTop: Spacing.sm },
  confirmBtn: { height: 52 },
});

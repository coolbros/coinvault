import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { specimenIngestionService } from '../../src/services/specimen/specimenIngestionService';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { GradePicker } from '../../src/components/GradePicker';
import { TagSelector } from '../../src/components/TagSelector';
import { ActionModal } from '../../src/components/ActionModal';

export default function NewSpecimenScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const loadSpecimens = useCollectionStore((s) => s.loadSpecimens);
  const tags = useCollectionStore((s) => s.tags);
  const createTag = useCollectionStore((s) => s.createTag);
  const currency = useSettingsStore((s) => s.currency);
  const currencySymbol = useSettingsStore((s) => s.currencySymbol);

  const [country, setCountry] = useState('');
  const [denomination, setDenomination] = useState('');
  const [year, setYear] = useState('');
  const [metal, setMetal] = useState('Silver');
  const [mint, setMint] = useState('');
  const [ruler, setRuler] = useState('');
  const [series, setSeries] = useState('');
  const [period, setPeriod] = useState('');
  const [weightG, setWeightG] = useState('');
  const [diameterMm, setDiameterMm] = useState('');
  const [catalogRefs, setCatalogRefs] = useState('');

  const [grade, setGrade] = useState('AU50');
  const [gradingService, setGradingService] = useState('Raw');
  const [certNumber, setCertNumber] = useState('');
  const [price, setPrice] = useState('');
  const [source, setSource] = useState('Dealer');
  const [seller, setSeller] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const [obverseUri, setObverseUri] = useState<string | null>(null);
  const [reverseUri, setReverseUri] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [photoSideModal, setPhotoSideModal] = useState<'obverse' | 'reverse' | null>(null);
  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string } | null>(null);
  const [savedSpecimenId, setSavedSpecimenId] = useState<string | null>(null);

  const pickPhoto = async (side: 'obverse' | 'reverse', useCamera: boolean) => {
    try {
      let res: ImagePicker.ImagePickerResult;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          setNoticeModal({
            title: 'Camera Permission Needed',
            message: 'Allow camera access to photograph your coin.',
          });
          return;
        }
        res = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.9 });
      } else {
        res = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.9 });
      }
      if (!res.canceled && res.assets?.[0]?.uri) {
        if (side === 'obverse') setObverseUri(res.assets[0].uri);
        else setReverseUri(res.assets[0].uri);
      }
    } catch (err: any) {
      setNoticeModal({ title: 'Image Error', message: err?.message || 'Could not load image.' });
    }
  };

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const handleSave = async () => {
    if (!country.trim() || !denomination.trim()) {
      setNoticeModal({
        title: 'Required Fields',
        message: 'Please enter at least the Country and Denomination.',
      });
      return;
    }

    const parsedYear = year.trim() ? parseInt(year.trim(), 10) : null;
    if (year.trim() && Number.isNaN(parsedYear)) {
      setNoticeModal({ title: 'Invalid Year', message: 'Enter a valid integer year (e.g. 1947 or -440).' });
      return;
    }

    const parsedPrice = price.trim() ? parseFloat(price.trim()) : null;
    if (price.trim() && (parsedPrice === null || !Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setNoticeModal({ title: 'Invalid Price', message: 'Enter a valid positive purchase price.' });
      return;
    }

    const parsedWeight = weightG.trim() ? parseFloat(weightG.trim()) : null;
    const parsedDiameter = diameterMm.trim() ? parseFloat(diameterMm.trim()) : null;

    setIsSaving(true);
    try {
      const specimen = await specimenIngestionService.ingest({
        obverseImageUri: obverseUri || null,
        reverseImageUri: reverseUri || null,
        coinType: {
          country: country.trim(),
          denomination: denomination.trim(),
          year_start: parsedYear,
          year_end: parsedYear,
          metal: metal.trim() || null,
          mint: mint.trim() || null,
          ruler: ruler.trim() || null,
          coin_series: series.trim() || null,
          historical_period: period.trim() || null,
          weight_g: parsedWeight && Number.isFinite(parsedWeight) ? parsedWeight : null,
          diameter_mm: parsedDiameter && Number.isFinite(parsedDiameter) ? parsedDiameter : null,
          catalog_references: catalogRefs
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          is_reference_type: 0,
        },
        specimen: {
          custom_name: `${country.trim()} ${denomination.trim()} (${parsedYear ?? 'Undated'})`,
          user_grade: grade.trim() || 'VF20',
          grading_service: gradingService.trim() || 'Raw',
          certification_number: certNumber.trim() || null,
          acquisition_price: parsedPrice,
          acquisition_currency: currency,
          acquisition_source: source.trim() || 'Manual Entry',
          seller: seller.trim() || null,
          notes: notes.trim() || null,
          tagIds: selectedTagIds,
        },
        runGrading: true,
        runValuation: true,
      });

      loadSpecimens();
      setSavedSpecimenId(specimen.id);
    } catch (err: any) {
      setNoticeModal({ title: 'Save Failed', message: err?.message || 'Failed to save specimen.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        SPECIMEN PHOTOGRAPHS
      </Text>
      <View style={styles.photoRow}>
        <TouchableOpacity
          style={[
            styles.photoBox,
            { backgroundColor: colors.surface, borderColor: colors.borderLight },
          ]}
          onPress={() => setPhotoSideModal('obverse')}
          activeOpacity={0.8}
        >
          {obverseUri ? (
            <Image source={{ uri: obverseUri }} style={styles.photoImg} resizeMode="cover" />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons name="camera" size={26} color={colors.primary} />
              <Text style={[styles.photoLabel, { color: colors.textSecondary }]}>Add Obverse</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.photoBox,
            { backgroundColor: colors.surface, borderColor: colors.borderLight },
          ]}
          onPress={() => setPhotoSideModal('reverse')}
          activeOpacity={0.8}
        >
          {reverseUri ? (
            <Image source={{ uri: reverseUri }} style={styles.photoImg} resizeMode="cover" />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons name="camera-outline" size={26} color={colors.textSecondary} />
              <Text style={[styles.photoLabel, { color: colors.textSecondary }]}>Add Reverse</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        COIN CLASSIFICATION
      </Text>
      <Card style={styles.formCard} variant="surface">
        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 2, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>COUNTRY *</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={country}
              onChangeText={setCountry}
              placeholder="e.g. India, United States"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>YEAR (- BCE)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={year}
              onChangeText={setYear}
              placeholder="1947"
              placeholderTextColor={colors.textMuted}
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>DENOMINATION *</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={denomination}
              onChangeText={setDenomination}
              placeholder="e.g. 1 Rupee, 1 Dollar"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SERIES</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={series}
              onChangeText={setSeries}
              placeholder="e.g. Morgan Dollar"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>METAL</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={metal}
              onChangeText={setMetal}
              placeholder="Silver (.900), Gold (22k)"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>MINT</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={mint}
              onChangeText={setMint}
              placeholder="e.g. Bombay, Phila"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>WEIGHT (GRAMS)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={weightG}
              onChangeText={setWeightG}
              placeholder="e.g. 11.66"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>DIAMETER (MM)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={diameterMm}
              onChangeText={setDiameterMm}
              placeholder="e.g. 28.0"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>RULER / AUTHORITY</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={ruler}
              onChangeText={setRuler}
              placeholder="e.g. King George VI"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>HISTORICAL PERIOD</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={period}
              onChangeText={setPeriod}
              placeholder="e.g. Victorian Era"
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
            value={catalogRefs}
            onChangeText={setCatalogRefs}
            placeholder="Comma-separated: KM# 559, Spink 3866"
            placeholderTextColor={colors.textMuted}
          />
        </View>
      </Card>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        OWNERSHIP, GRADE & TAGS
      </Text>
      <Card style={styles.formCard} variant="surface">
        <GradePicker value={grade} onChange={setGrade} />

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>GRADING SERVICE</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={gradingService}
              onChangeText={setGradingService}
              placeholder="Raw, PCGS, NGC"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>CERT SLAB #</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={certNumber}
              onChangeText={setCertNumber}
              placeholder="Optional"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
              PURCHASE PRICE ({currencySymbol})
            </Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={price}
              onChangeText={setPrice}
              placeholder="0.00"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SOURCE</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
              ]}
              value={source}
              onChangeText={setSource}
              placeholder="Dealer, Auction"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SELLER / AUCTION</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
            ]}
            value={seller}
            onChangeText={setSeller}
            placeholder="e.g. Heritage Auctions, Local Coin Shop"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>COLLECTOR NOTES</Text>
          <TextInput
            style={[
              styles.input,
              {
                height: 64,
                textAlignVertical: 'top',
                backgroundColor: colors.elevated,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Provenance, toning, die variety..."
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

      <Button
        title={isSaving ? 'Preserving...' : 'Save Specimen to Vault'}
        icon={<Ionicons name="checkmark-circle" size={18} color="#101214" />}
        onPress={handleSave}
        disabled={isSaving}
        loading={isSaving}
        size="lg"
        style={{ marginTop: Spacing.sm }}
      />

      <ActionModal
        visible={photoSideModal !== null}
        title={photoSideModal === 'obverse' ? 'Obverse Photo' : 'Reverse Photo'}
        message="Choose photograph source:"
        onClose={() => setPhotoSideModal(null)}
        actions={[
          ...(Platform.OS !== 'web'
            ? [
                {
                  label: 'Take Photo',
                  variant: 'primary' as const,
                  icon: 'camera-outline' as const,
                  onPress: () => photoSideModal && pickPhoto(photoSideModal, true),
                },
              ]
            : []),
          {
            label: 'Choose from Gallery',
            variant: Platform.OS === 'web' ? ('primary' as const) : ('secondary' as const),
            icon: 'images-outline',
            onPress: () => photoSideModal && pickPhoto(photoSideModal, false),
          },
          { label: 'Cancel', variant: 'cancel', onPress: () => {} },
        ]}
      />

      <ActionModal
        visible={noticeModal !== null}
        title={noticeModal?.title || ''}
        message={noticeModal?.message}
        onClose={() => setNoticeModal(null)}
        actions={[{ label: 'OK', variant: 'primary', onPress: () => {} }]}
      />

      <ActionModal
        visible={savedSpecimenId !== null}
        title="Specimen Preserved"
        message="Your physical coin has been added to your vault."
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
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  sectionHeader: { ...Typography.micro, letterSpacing: 0.8, marginBottom: Spacing.xs, marginLeft: 4 },
  photoRow: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md },
  photoBox: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  photoImg: { width: '100%', height: '100%' },
  photoPlaceholder: { alignItems: 'center' },
  photoLabel: { ...Typography.caption, marginTop: 4, fontWeight: '600' },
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
});

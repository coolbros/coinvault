import React, { useState, useEffect } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../../src/constants/theme';
import { useCollectionStore } from '../../../src/stores/collectionStore';
import { useSettingsStore } from '../../../src/stores/settingsStore';
import { Card } from '../../../src/components/Card';
import { Button } from '../../../src/components/Button';
import { GradePicker } from '../../../src/components/GradePicker';
import { TagSelector } from '../../../src/components/TagSelector';
import { ActionModal } from '../../../src/components/ActionModal';
import { Specimen } from '../../../src/db/schema';
import { imageProcessor } from '../../../src/services/image/imageProcessor';

export default function EditSpecimenScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useThemeColors();
  const getSpecimenById = useCollectionStore((s) => s.getSpecimenById);
  const updateSpecimenDetails = useCollectionStore((s) => s.updateSpecimenDetails);
  const tags = useCollectionStore((s) => s.tags);
  const createTag = useCollectionStore((s) => s.createTag);
  const currencySymbol = useSettingsStore((s) => s.currencySymbol);

  const [specimen, setSpecimen] = useState<Specimen | null>(null);
  const [customName, setCustomName] = useState('');
  const [grade, setGrade] = useState('');
  const [service, setService] = useState('');
  const [certNum, setCertNum] = useState('');
  const [price, setPrice] = useState('');
  const [acqDate, setAcqDate] = useState('');
  const [source, setSource] = useState('');
  const [seller, setSeller] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  // CoinType fields
  const [country, setCountry] = useState('');
  const [denomination, setDenomination] = useState('');
  const [year, setYear] = useState('');
  const [metal, setMetal] = useState('');
  const [mint, setMint] = useState('');
  const [ruler, setRuler] = useState('');
  const [series, setSeries] = useState('');
  const [weightG, setWeightG] = useState('');
  const [diameterMm, setDiameterMm] = useState('');
  const [catalogRefs, setCatalogRefs] = useState('');

  // Photos
  const [obverseUri, setObverseUri] = useState<string | null>(null);
  const [reverseUri, setReverseUri] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [photoSideModal, setPhotoSideModal] = useState<'obverse' | 'reverse' | null>(null);
  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string; goBack?: boolean } | null>(null);

  useEffect(() => {
    if (!id) return;
    const s = getSpecimenById(id);
    if (s) {
      setSpecimen(s);
      setCustomName(s.custom_name || '');
      setGrade(s.user_grade || '');
      setService(s.grading_service || 'Raw');
      setCertNum(s.certification_number || '');
      setPrice(s.acquisition_price !== null && s.acquisition_price !== undefined ? String(s.acquisition_price) : '');
      setAcqDate(s.acquisition_date || '');
      setSource(s.acquisition_source || '');
      setSeller(s.seller || '');
      setNotes(s.notes || '');
      setSelectedTagIds(s.tags ? s.tags.map((t) => t.id) : []);
      setObverseUri(s.obverse_image_path || null);
      setReverseUri(s.reverse_image_path || null);

      if (s.coin_type) {
        setCountry(s.coin_type.country || '');
        setDenomination(s.coin_type.denomination || '');
        setYear(s.coin_type.year_start !== null && s.coin_type.year_start !== undefined ? String(s.coin_type.year_start) : '');
        setMetal(s.coin_type.metal || '');
        setMint(s.coin_type.mint || '');
        setRuler(s.coin_type.ruler || '');
        setSeries(s.coin_type.coin_series || '');
        setWeightG(s.coin_type.weight_g ? String(s.coin_type.weight_g) : '');
        setDiameterMm(s.coin_type.diameter_mm ? String(s.coin_type.diameter_mm) : '');
        setCatalogRefs(s.coin_type.catalog_references?.join(', ') || '');
      }
    }
  }, [id, getSpecimenById]);

  if (!specimen) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Specimen not found.</Text>
      </View>
    );
  }

  const pickPhoto = async (side: 'obverse' | 'reverse', useCamera: boolean) => {
    try {
      let res: ImagePicker.ImagePickerResult;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') return;
        res = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.9 });
      } else {
        res = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.9 });
      }
      if (!res.canceled && res.assets?.[0]?.uri) {
        if (side === 'obverse') setObverseUri(res.assets[0].uri);
        else setReverseUri(res.assets[0].uri);
      }
    } catch (err: any) {
      setNoticeModal({ title: 'Image Error', message: err?.message || 'Failed to pick photo.' });
    }
  };

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSave = async () => {
    if (!country.trim() || !denomination.trim()) {
      setNoticeModal({ title: 'Required Fields', message: 'Country and Denomination cannot be empty.' });
      return;
    }

    const parsedYear = year.trim() ? parseInt(year.trim(), 10) : null;
    if (year.trim() && Number.isNaN(parsedYear)) {
      setNoticeModal({ title: 'Invalid Year', message: 'Enter a valid integer year (e.g. 1947 or -440).' });
      return;
    }

    const parsedPrice = price.trim() ? parseFloat(price.trim()) : null;
    if (price.trim() && (parsedPrice === null || !Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setNoticeModal({ title: 'Invalid Price', message: 'Enter a valid numeric purchase price.' });
      return;
    }

    const parsedWeight = weightG.trim() ? parseFloat(weightG.trim()) : null;
    const parsedDiameter = diameterMm.trim() ? parseFloat(diameterMm.trim()) : null;

    setIsSaving(true);
    try {
      let persistedObv = obverseUri;
      let persistedRev = reverseUri;

      if (obverseUri && obverseUri !== specimen.obverse_image_path) {
        const processed = await imageProcessor.processAndPersist(obverseUri, 'obverse');
        persistedObv = processed.originalPath;
      }
      if (reverseUri && reverseUri !== specimen.reverse_image_path) {
        const processed = await imageProcessor.processAndPersist(reverseUri, 'reverse');
        persistedRev = processed.originalPath;
      }

      updateSpecimenDetails(
        specimen.id,
        {
          custom_name: customName.trim() || null,
          user_grade: grade.trim() || null,
          grading_service: service.trim() || 'Raw',
          certification_number: certNum.trim() || null,
          acquisition_date: acqDate.trim() || null,
          acquisition_price: parsedPrice,
          acquisition_source: source.trim() || null,
          seller: seller.trim() || null,
          notes: notes.trim() || null,
          obverse_image_path: persistedObv,
          reverse_image_path: persistedRev,
          tag_ids: selectedTagIds,
        },
        {
          country: country.trim(),
          denomination: denomination.trim(),
          year_start: parsedYear,
          year_end: parsedYear,
          metal: metal.trim() || null,
          mint: mint.trim() || null,
          ruler: ruler.trim() || null,
          coin_series: series.trim() || null,
          weight_g: parsedWeight && Number.isFinite(parsedWeight) ? parsedWeight : null,
          diameter_mm: parsedDiameter && Number.isFinite(parsedDiameter) ? parsedDiameter : null,
          catalog_references: catalogRefs
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
        }
      );

      setNoticeModal({
        title: 'Updated',
        message: 'Specimen and classification details updated.',
        goBack: true,
      });
    } catch (err: any) {
      setNoticeModal({ title: 'Error', message: err?.message || 'Failed to update specimen.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Photo Editor */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>PHOTOGRAPHS</Text>
      <View style={styles.photoRow}>
        <TouchableOpacity
          style={[styles.photoBox, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          onPress={() => setPhotoSideModal('obverse')}
        >
          {obverseUri ? (
            <Image source={{ uri: obverseUri }} style={styles.photoImg} resizeMode="cover" />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons name="camera" size={24} color={colors.primary} />
              <Text style={[styles.photoLabel, { color: colors.textSecondary }]}>Obverse</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.photoBox, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          onPress={() => setPhotoSideModal('reverse')}
        >
          {reverseUri ? (
            <Image source={{ uri: reverseUri }} style={styles.photoImg} resizeMode="cover" />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons name="camera-outline" size={24} color={colors.textSecondary} />
              <Text style={[styles.photoLabel, { color: colors.textSecondary }]}>Reverse</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Specimen Ownership & Grade */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        SPECIMEN DETAILS & TAGS
      </Text>
      <Card style={styles.formCard} variant="surface">
        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>CUSTOM SPECIMEN NAME</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
            value={customName}
            onChangeText={setCustomName}
            placeholder="Specimen title"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <GradePicker value={grade} onChange={setGrade} label="USER GRADE" />

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>GRADING SERVICE</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={service}
              onChangeText={setService}
              placeholder="Raw, PCGS, NGC"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SLAB CERT #</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={certNum}
              onChangeText={setCertNum}
              placeholder="e.g. 1234567-001"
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
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={price}
              onChangeText={setPrice}
              placeholder="0.00"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>ACQUISITION DATE</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={acqDate}
              onChangeText={setAcqDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SOURCE</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={source}
              onChangeText={setSource}
              placeholder="Auction, Dealer"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SELLER</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={seller}
              onChangeText={setSeller}
              placeholder="Heritage, etc."
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>NOTES & PROVENANCE</Text>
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
            value={notes}
            onChangeText={setNotes}
            placeholder="Notes..."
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

      {/* Classification Metadata */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        COIN CLASSIFICATION METADATA
      </Text>
      <Card style={styles.formCard} variant="surface">
        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 2, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>COUNTRY *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={country}
              onChangeText={setCountry}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>YEAR (- BCE)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={year}
              onChangeText={setYear}
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>DENOMINATION *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={denomination}
              onChangeText={setDenomination}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SERIES</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={series}
              onChangeText={setSeries}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>METAL</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={metal}
              onChangeText={setMetal}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>MINT</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={mint}
              onChangeText={setMint}
            />
          </View>
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>WEIGHT (G)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={weightG}
              onChangeText={setWeightG}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>DIAMETER (MM)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
              value={diameterMm}
              onChangeText={setDiameterMm}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>RULER / AUTHORITY</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
            value={ruler}
            onChangeText={setRuler}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: colors.textMuted }]}>CATALOG REFERENCES</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text }]}
            value={catalogRefs}
            onChangeText={setCatalogRefs}
          />
        </View>
      </Card>

      <Button
        title={isSaving ? 'Saving Changes...' : 'Save Changes'}
        onPress={handleSave}
        disabled={isSaving}
        loading={isSaving}
        size="lg"
      />

      <ActionModal
        visible={photoSideModal !== null}
        title={photoSideModal === 'obverse' ? 'Obverse Photo' : 'Reverse Photo'}
        message="Update or remove photograph:"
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
          {
            label: 'Remove Photo',
            variant: 'danger',
            icon: 'trash-outline',
            onPress: () => {
              if (photoSideModal === 'obverse') setObverseUri(null);
              else setReverseUri(null);
            },
          },
          { label: 'Cancel', variant: 'cancel', onPress: () => {} },
        ]}
      />

      <ActionModal
        visible={noticeModal !== null}
        title={noticeModal?.title || ''}
        message={noticeModal?.message}
        onClose={() => {
          const goBack = noticeModal?.goBack;
          setNoticeModal(null);
          if (goBack) router.back();
        }}
        actions={[
          {
            label: 'OK',
            variant: 'primary',
            onPress: () => {
              if (noticeModal?.goBack) router.back();
            },
          },
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  loadingText: { ...Typography.subtitle },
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

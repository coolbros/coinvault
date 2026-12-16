import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import { useScanStore } from '../../src/stores/scanStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { QualityIndicator } from '../../src/components/QualityIndicator';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { ActionModal } from '../../src/components/ActionModal';
import { SEED_COIN_TYPES } from '../../src/db/seedData';

export default function ScanScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const {
    obverseImageUri,
    reverseImageUri,
    obverseQuality,
    reverseQuality,
    isAnalyzing,
    errorMessage,
    setObverseImage,
    setReverseImage,
    clearScan,
    runIdentification,
    saveAsUnidentifiedSpecimen,
  } = useScanStore();

  const loadSpecimens = useCollectionStore((s) => s.loadSpecimens);
  const aiProvider = useSettingsStore((s) => s.aiProvider);
  const geminiApiKey = useSettingsStore((s) => s.geminiApiKey);

  const [activeSide, setActiveSide] = useState<'obverse' | 'reverse'>('obverse');
  const [showHints, setShowHints] = useState(false);
  const [countryHint, setCountryHint] = useState('');
  const [yearHint, setYearHint] = useState('');
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SEED_COIN_TYPES[0].id);

  const [sourceModalSide, setSourceModalSide] = useState<'obverse' | 'reverse' | null>(null);
  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string } | null>(null);

  const pickImage = async (side: 'obverse' | 'reverse', useCamera: boolean) => {
    try {
      let result: ImagePicker.ImagePickerResult;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          setNoticeModal({
            title: 'Camera Permission Required',
            message: 'Please allow camera access in your device settings to photograph physical coins.',
          });
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.9,
        });
      } else {
        if (Platform.OS !== 'web') {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') {
            setNoticeModal({
              title: 'Photo Library Permission Required',
              message: 'Please allow photo library access to import coin photographs.',
            });
            return;
          }
        }
        result = await ImagePicker.launchImageLibraryAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.9,
        });
      }

      if (!result.canceled && result.assets?.[0]?.uri) {
        const uri = result.assets[0].uri;
        if (side === 'obverse') {
          await setObverseImage(uri);
          setActiveSide('reverse');
        } else {
          await setReverseImage(uri);
        }
      }
    } catch (err: any) {
      console.error('Error selecting coin photo:', err);
      setNoticeModal({
        title: 'Image Selection Failed',
        message: err?.message || 'Could not load the selected photograph.',
      });
    }
  };

  const handleRunIdentification = async () => {
    if (!obverseImageUri) {
      setNoticeModal({
        title: 'Missing Obverse Photo',
        message: 'Please capture or import at least the obverse (heads) side of the coin.',
      });
      return;
    }

    const parsedYear = yearHint.trim() ? parseInt(yearHint.trim(), 10) : undefined;
    const hints = {
      countryHint: countryHint.trim() || undefined,
      yearHint: parsedYear !== undefined && !Number.isNaN(parsedYear) ? parsedYear : undefined,
      sampleCoinId:
        aiProvider === 'mock' && !countryHint.trim() && !yearHint.trim()
          ? selectedSampleId
          : undefined,
    };

    const result = await runIdentification(hints);
    if (result) {
      router.push('/scan/confirm');
    }
  };

  const isGeminiMissingKey = aiProvider === 'gemini' && !geminiApiKey.trim();

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Top Info Banner */}
      <View style={styles.topInfo}>
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.providerBadge,
              {
                backgroundColor: colors.surface,
                borderColor: isGeminiMissingKey ? colors.warning : colors.primaryDark,
              },
            ]}
          >
            <Ionicons
              name={aiProvider === 'gemini' ? 'flash' : 'cube-outline'}
              size={12}
              color={isGeminiMissingKey ? colors.warning : colors.primary}
            />
            <Text
              style={[
                styles.providerBadgeText,
                { color: isGeminiMissingKey ? colors.warning : colors.primary },
              ]}
            >
              {aiProvider === 'gemini'
                ? geminiApiKey.trim()
                  ? 'Gemini 2.5 Flash Vision'
                  : 'Gemini Selected — API Key Required'
                : 'Offline Catalog Demo Mode'}
            </Text>
          </View>
        </View>
        <Text style={[styles.bannerTitle, { color: colors.text }]}>
          Numismatic Dual-Side Scanner
        </Text>
        <Text style={[styles.bannerSubtitle, { color: colors.textSecondary }]}>
          Capture or import obverse (heads) and reverse (tails) photos for attribution and grading.
        </Text>
      </View>

      {/* Missing Gemini Key Prompt */}
      {isGeminiMissingKey && (
        <Card style={[styles.warningCard, { borderColor: colors.warning }]} variant="surface">
          <Ionicons name="key-outline" size={20} color={colors.warning} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.warningTitle, { color: colors.warning }]}>
              Gemini API Key Not Configured
            </Text>
            <Text style={[styles.warningSub, { color: colors.textSecondary }]}>
              Add your Google AI Studio key in Settings to use live photo recognition, or switch to Offline Catalog Demo.
            </Text>
          </View>
          <Button
            title="Settings"
            size="sm"
            variant="outline"
            onPress={() => router.push('/(tabs)/profile')}
          />
        </Card>
      )}

      {/* Dual Coin Photography Target Cards */}
      <View style={styles.photoDualRow}>
        {/* Obverse Box */}
        <View style={styles.photoCol}>
          <Text style={[styles.sideLabel, { color: colors.textSecondary }]}>1. OBVERSE (HEADS)</Text>
          <TouchableOpacity
            style={[
              styles.coinFrame,
              {
                backgroundColor: colors.surface,
                borderColor: obverseImageUri
                  ? colors.primaryDark
                  : activeSide === 'obverse'
                  ? colors.primary
                  : colors.border,
                borderStyle: obverseImageUri ? 'solid' : 'dashed',
              },
            ]}
            onPress={() => {
              setActiveSide('obverse');
              setSourceModalSide('obverse');
            }}
            activeOpacity={0.8}
          >
            {obverseImageUri ? (
              <>
                <Image source={{ uri: obverseImageUri }} style={styles.coinImage} resizeMode="cover" />
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => setObverseImage(null)}
                >
                  <Ionicons name="close" size={14} color="#FFFFFF" />
                </TouchableOpacity>
                <View style={[styles.retakePill, { borderColor: colors.primary }]}>
                  <Ionicons name="camera-reverse" size={12} color="#FFFFFF" />
                  <Text style={styles.retakeText}>Replace</Text>
                </View>
              </>
            ) : (
              <View style={styles.emptyPhotoTarget}>
                <View style={[styles.targetRing, { borderColor: colors.primaryDark }]}>
                  <Ionicons name="camera" size={28} color={colors.primary} />
                </View>
                <Text style={[styles.tapToCaptureText, { color: colors.text }]}>Tap to Add</Text>
                <Text style={[styles.tapSub, { color: colors.textMuted }]}>Camera or Gallery</Text>
              </View>
            )}
          </TouchableOpacity>
          <View style={styles.quickPickRow}>
            {Platform.OS !== 'web' && (
              <TouchableOpacity
                style={[styles.quickPickBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => pickImage('obverse', true)}
              >
                <Ionicons name="camera-outline" size={14} color={colors.primary} />
                <Text style={[styles.quickPickText, { color: colors.textSecondary }]}>Camera</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.quickPickBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => pickImage('obverse', false)}
            >
              <Ionicons name="images-outline" size={14} color={colors.primary} />
              <Text style={[styles.quickPickText, { color: colors.textSecondary }]}>Gallery</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Reverse Box */}
        <View style={styles.photoCol}>
          <Text style={[styles.sideLabel, { color: colors.textSecondary }]}>2. REVERSE (TAILS)</Text>
          <TouchableOpacity
            style={[
              styles.coinFrame,
              {
                backgroundColor: colors.surface,
                borderColor: reverseImageUri
                  ? colors.primaryDark
                  : activeSide === 'reverse'
                  ? colors.primary
                  : colors.border,
                borderStyle: reverseImageUri ? 'solid' : 'dashed',
              },
            ]}
            onPress={() => {
              setActiveSide('reverse');
              setSourceModalSide('reverse');
            }}
            activeOpacity={0.8}
          >
            {reverseImageUri ? (
              <>
                <Image source={{ uri: reverseImageUri }} style={styles.coinImage} resizeMode="cover" />
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => setReverseImage(null)}
                >
                  <Ionicons name="close" size={14} color="#FFFFFF" />
                </TouchableOpacity>
                <View style={[styles.retakePill, { borderColor: colors.primary }]}>
                  <Ionicons name="camera-reverse" size={12} color="#FFFFFF" />
                  <Text style={styles.retakeText}>Replace</Text>
                </View>
              </>
            ) : (
              <View style={styles.emptyPhotoTarget}>
                <View style={[styles.targetRing, { borderColor: colors.borderLight }]}>
                  <Ionicons name="camera-outline" size={28} color={colors.textSecondary} />
                </View>
                <Text style={[styles.tapToCaptureText, { color: colors.text }]}>Tap to Add</Text>
                <Text style={[styles.tapSub, { color: colors.textMuted }]}>Recommended</Text>
              </View>
            )}
          </TouchableOpacity>
          <View style={styles.quickPickRow}>
            {Platform.OS !== 'web' && (
              <TouchableOpacity
                style={[styles.quickPickBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => pickImage('reverse', true)}
              >
                <Ionicons name="camera-outline" size={14} color={colors.textSecondary} />
                <Text style={[styles.quickPickText, { color: colors.textSecondary }]}>Camera</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.quickPickBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => pickImage('reverse', false)}
            >
              <Ionicons name="images-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.quickPickText, { color: colors.textSecondary }]}>Gallery</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Independent Per-Side Quality Feedback */}
      {obverseQuality && (
        <QualityIndicator assessment={obverseQuality} label="Obverse" />
      )}
      {reverseQuality && (
        <QualityIndicator assessment={reverseQuality} label="Reverse" />
      )}

      {/* Single-side notice */}
      {obverseImageUri && !reverseImageUri && (
        <Card style={[styles.singleSideWarning, { borderLeftColor: colors.info }]} variant="elevated">
          <Ionicons name="information-circle" size={18} color={colors.info} />
          <Text style={[styles.singleSideText, { color: colors.textSecondary }]}>
            Single-image mode: Mint mark or reverse legends may have reduced certainty. Adding the reverse improves attribution.
          </Text>
        </Card>
      )}

      {/* Offline Demo Sample Selector */}
      {aiProvider === 'mock' && (
        <Card style={styles.demoCard} variant="surface">
          <Text style={[styles.hintInputLabel, { color: colors.primary }]}>
            OFFLINE CATALOG DEMO — REFERENCE MATCH TARGET
          </Text>
          <Text style={[styles.demoSub, { color: colors.textSecondary }]}>
            In offline mode, choose a catalog reference to simulate attribution (or enter hints below):
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sampleRow}>
            {SEED_COIN_TYPES.slice(0, 6).map((c) => {
              const isSelected = selectedSampleId === c.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[
                    styles.sampleChip,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.elevated,
                      borderColor: isSelected ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedSampleId(c.id)}
                >
                  <Text
                    style={[
                      styles.sampleChipText,
                      { color: isSelected ? '#101214' : colors.textSecondary },
                    ]}
                  >
                    {c.country.split(' ')[0]} {c.denomination}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Card>
      )}

      {/* Optional Hints */}
      <TouchableOpacity
        style={styles.hintsToggle}
        onPress={() => setShowHints((v) => !v)}
      >
        <Ionicons
          name={showHints ? 'chevron-down' : 'chevron-forward'}
          size={16}
          color={colors.primary}
        />
        <Text style={[styles.hintsToggleText, { color: colors.primary }]}>
          {showHints ? 'Hide Collector Hints' : 'Add Optional Hints (Country / Year)'}
        </Text>
      </TouchableOpacity>

      {showHints && (
        <Card style={styles.hintsCard} variant="surface">
          <Text style={[styles.hintInputLabel, { color: colors.textMuted }]}>
            KNOWN COUNTRY / REGION
          </Text>
          <TextInput
            style={[
              styles.hintInput,
              { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
            ]}
            value={countryHint}
            onChangeText={setCountryHint}
            placeholder="e.g. India, United States, United Kingdom, Rome"
            placeholderTextColor={colors.textMuted}
          />
          <Text style={[styles.hintInputLabel, { color: colors.textMuted, marginTop: Spacing.sm }]}>
            KNOWN YEAR (USE NEGATIVE FOR BCE)
          </Text>
          <TextInput
            style={[
              styles.hintInput,
              { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.text },
            ]}
            value={yearHint}
            onChangeText={setYearHint}
            placeholder="e.g. 1947, 1881, or -440"
            placeholderTextColor={colors.textMuted}
            keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
          />
        </Card>
      )}

      {/* Error Message banner */}
      {errorMessage && (
        <Card style={[styles.errorCard, { borderColor: colors.danger }]} variant="elevated">
          <Ionicons name="warning" size={20} color={colors.danger} />
          <Text style={[styles.errorText, { color: colors.danger }]}>{errorMessage}</Text>
          <Button
            title="Save as Unidentified Specimen"
            variant="outline"
            size="sm"
            onPress={async () => {
              const spec = await saveAsUnidentifiedSpecimen();
              if (spec) {
                loadSpecimens();
                router.push(`/specimen/${spec.id}`);
              }
            }}
            style={{ marginTop: Spacing.sm }}
          />
        </Card>
      )}

      {/* Action Buttons */}
      <View style={styles.buttonGroup}>
        <Button
          title={
            isAnalyzing
              ? 'Analyzing Coin Characteristics...'
              : aiProvider === 'gemini'
              ? 'Identify with Gemini Vision'
              : 'Preview Demo Attribution'
          }
          icon={
            isAnalyzing ? (
              <ActivityIndicator size="small" color="#101214" />
            ) : (
              <Ionicons name="sparkles" size={18} color="#101214" />
            )
          }
          onPress={handleRunIdentification}
          disabled={!obverseImageUri || isAnalyzing}
          loading={isAnalyzing}
          size="lg"
          style={styles.primaryScanBtn}
        />

        {(obverseImageUri || reverseImageUri) && (
          <Button
            title="Clear & Start Over"
            variant="ghost"
            onPress={clearScan}
            disabled={isAnalyzing}
            style={{ marginTop: Spacing.xs }}
          />
        )}
      </View>

      {/* Cross-platform Photo Source Modal */}
      <ActionModal
        visible={sourceModalSide !== null}
        title={sourceModalSide === 'obverse' ? 'Obverse Photograph' : 'Reverse Photograph'}
        message="Choose how to provide the coin photograph:"
        onClose={() => setSourceModalSide(null)}
        actions={[
          ...(Platform.OS !== 'web'
            ? [
                {
                  label: 'Take Photo with Camera',
                  variant: 'primary' as const,
                  icon: 'camera-outline' as const,
                  onPress: () => {
                    if (sourceModalSide) pickImage(sourceModalSide, true);
                  },
                },
              ]
            : []),
          {
            label: 'Choose from Photo Library',
            variant: Platform.OS === 'web' ? ('primary' as const) : ('secondary' as const),
            icon: 'images-outline',
            onPress: () => {
              if (sourceModalSide) pickImage(sourceModalSide, false);
            },
          },
          {
            label: 'Cancel',
            variant: 'cancel',
            onPress: () => {},
          },
        ]}
      />

      <ActionModal
        visible={noticeModal !== null}
        title={noticeModal?.title || ''}
        message={noticeModal?.message}
        onClose={() => setNoticeModal(null)}
        actions={[{ label: 'OK', variant: 'primary', onPress: () => {} }]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  topInfo: { marginBottom: Spacing.md },
  badgeRow: { flexDirection: 'row', marginBottom: Spacing.xs },
  providerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    gap: 5,
  },
  providerBadgeText: { ...Typography.micro, fontWeight: '700' },
  bannerTitle: { ...Typography.header },
  bannerSubtitle: { ...Typography.body, marginTop: 2 },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 2,
    marginBottom: Spacing.md,
  },
  warningTitle: { ...Typography.caption, fontWeight: '700' },
  warningSub: { ...Typography.micro, marginTop: 2 },
  photoDualRow: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md },
  photoCol: { flex: 1 },
  sideLabel: {
    ...Typography.micro,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  coinFrame: {
    aspectRatio: 1,
    borderRadius: BorderRadius.xl,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  coinImage: { width: '100%', height: '100%' },
  emptyPhotoTarget: { alignItems: 'center', justifyContent: 'center', padding: Spacing.sm },
  targetRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  tapToCaptureText: { ...Typography.caption, fontWeight: '600' },
  tapSub: { ...Typography.micro, marginTop: 1 },
  removeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  retakePill: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: '#000000B3',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 0.5,
  },
  retakeText: { ...Typography.micro, color: '#FFFFFF', fontWeight: '700' },
  quickPickRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  quickPickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  quickPickText: { ...Typography.micro, fontWeight: '600' },
  singleSideWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    marginVertical: Spacing.xs,
    gap: Spacing.xs,
    borderLeftWidth: 3,
  },
  singleSideText: { ...Typography.caption, flex: 1 },
  demoCard: { padding: Spacing.md, marginVertical: Spacing.xs },
  demoSub: { ...Typography.micro, marginBottom: Spacing.xs },
  sampleRow: { gap: 6, paddingTop: 2 },
  sampleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  sampleChipText: { ...Typography.micro, fontWeight: '700' },
  hintsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    gap: 4,
  },
  hintsToggleText: { ...Typography.caption, fontWeight: '600' },
  hintsCard: { padding: Spacing.md, marginBottom: Spacing.md },
  hintInputLabel: { ...Typography.micro, letterSpacing: 0.6, marginBottom: 4 },
  hintInput: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: 14,
  },
  errorCard: { padding: Spacing.md, marginVertical: Spacing.sm, borderWidth: 1 },
  errorText: { ...Typography.caption, marginTop: 4 },
  buttonGroup: { marginTop: Spacing.md },
  primaryScanBtn: { height: 52 },
});

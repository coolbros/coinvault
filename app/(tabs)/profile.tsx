import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
} from 'react-native';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, useThemeColors } from '../../src/constants/theme';
import {
  useSettingsStore,
  Currency,
  GradingStandard,
  SpotPricesPerGram,
} from '../../src/stores/settingsStore';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { jsonBackupService, BackupData } from '../../src/services/export/jsonBackup';
import { csvExportService } from '../../src/services/export/csvExport';
import { GeminiCoinIdentificationProvider } from '../../src/services/ai/geminiProvider';
import { specimenRepository } from '../../src/db/repositories/specimenRepository';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { ActionModal } from '../../src/components/ActionModal';

function triggerWebDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ProfileSettingsScreen() {
  const colors = useThemeColors();
  const {
    currency,
    setCurrency,
    unitSystem,
    setUnitSystem,
    themeMode,
    setThemeMode,
    defaultGradingSystem,
    setDefaultGradingSystem,
    aiProvider,
    setAIProvider,
    geminiApiKey,
    setGeminiApiKey,
    spotPrices,
    setSpotPrice,
    resetSpotPrices,
  } = useSettingsStore();

  const loadSpecimens = useCollectionStore((s) => s.loadSpecimens);
  const loadTags = useCollectionStore((s) => s.loadTags);

  const [apiKeyInput, setApiKeyInput] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [spotDrafts, setSpotDrafts] = useState<Record<keyof SpotPricesPerGram, string>>({
    gold: String(spotPrices.gold),
    silver: String(spotPrices.silver),
    platinum: String(spotPrices.platinum),
    palladium: String(spotPrices.palladium),
    copper: String(spotPrices.copper),
  });

  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupData | null>(null);

  useEffect(() => {
    setApiKeyInput(geminiApiKey);
  }, [geminiApiKey]);

  useEffect(() => {
    setSpotDrafts({
      gold: String(spotPrices.gold),
      silver: String(spotPrices.silver),
      platinum: String(spotPrices.platinum),
      palladium: String(spotPrices.palladium),
      copper: String(spotPrices.copper),
    });
  }, [spotPrices]);

  const currencies: Currency[] = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'CHF'];
  const gradingSystems: Array<{ key: GradingStandard; label: string }> = [
    { key: 'sheldon_70', label: 'Sheldon Scale (1–70)' },
    { key: 'european', label: 'European Descriptive' },
    { key: 'adjectival', label: 'Adjectival (Good to Uncirculated)' },
  ];

  const handleSaveApiKey = async () => {
    await setGeminiApiKey(apiKeyInput.trim());
    setNoticeModal({
      title: 'API Key Saved',
      message: apiKeyInput.trim()
        ? 'Gemini API Key saved securely on this device.'
        : 'Gemini API Key cleared from local storage.',
    });
  };

  const handleTestApiKey = async () => {
    const keyToTest = apiKeyInput.trim() || geminiApiKey.trim();
    if (!keyToTest) {
      setNoticeModal({ title: 'No Key Entered', message: 'Paste your Gemini API key first.' });
      return;
    }
    setIsTestingKey(true);
    try {
      const provider = new GeminiCoinIdentificationProvider(keyToTest);
      const res = await provider.testConnection();
      setNoticeModal({
        title: res.ok ? 'Connection Verified' : 'Connection Failed',
        message: res.message,
      });
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleSaveSpotPrices = () => {
    (Object.keys(spotDrafts) as Array<keyof SpotPricesPerGram>).forEach((metal) => {
      const num = parseFloat(spotDrafts[metal]);
      if (Number.isFinite(num) && num >= 0) {
        setSpotPrice(metal, num);
      }
    });
    setNoticeModal({
      title: 'Bullion Index Updated',
      message: 'Spot prices saved. Tap "Re-value" on any specimen to update its valuation.',
    });
  };

  const handleExportJson = async () => {
    setIsExporting(true);
    try {
      const backupData = jsonBackupService.createBackup();
      const jsonString = JSON.stringify(backupData, null, 2);
      const filename = `coinvault_backup_${new Date().toISOString().split('T')[0]}.json`;

      if (Platform.OS === 'web') {
        triggerWebDownload(filename, jsonString, 'application/json');
        setNoticeModal({ title: 'Backup Downloaded', message: `Saved ${filename}` });
        return;
      }

      const fileUri = `${FileSystem.documentDirectory || ''}${filename}`;
      await FileSystem.writeAsStringAsync(fileUri, jsonString);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          dialogTitle: 'Export CoinVault Backup',
        });
      } else {
        setNoticeModal({ title: 'Export Ready', message: `Backup file written to: ${fileUri}` });
      }
    } catch (err: any) {
      setNoticeModal({ title: 'Export Error', message: err?.message || 'Failed to export backup.' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const allSpecimens = specimenRepository.list();
      const csvString = csvExportService.generateCsv(allSpecimens);
      const filename = `coinvault_inventory_${new Date().toISOString().split('T')[0]}.csv`;

      if (Platform.OS === 'web') {
        triggerWebDownload(filename, csvString, 'text/csv;charset=utf-8;');
        setNoticeModal({ title: 'CSV Downloaded', message: `Saved ${filename}` });
        return;
      }

      const fileUri = `${FileSystem.documentDirectory || ''}${filename}`;
      await FileSystem.writeAsStringAsync(fileUri, csvString);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Collection CSV',
        });
      } else {
        setNoticeModal({ title: 'Export Ready', message: `CSV inventory written to: ${fileUri}` });
      }
    } catch (err: any) {
      setNoticeModal({ title: 'Export Error', message: err?.message || 'Failed to export CSV.' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportBackup = async () => {
    try {
      const docResult = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (docResult.canceled || !docResult.assets?.[0]) return;

      const asset = docResult.assets[0];
      let fileContent = '';
      if (Platform.OS === 'web') {
        if (asset.file) {
          fileContent = await asset.file.text();
        } else {
          const resp = await fetch(asset.uri);
          fileContent = await resp.text();
        }
      } else {
        fileContent = await FileSystem.readAsStringAsync(asset.uri);
      }

      const validation = jsonBackupService.validateBackup(fileContent);
      if (!validation.valid || !validation.data) {
        setNoticeModal({
          title: 'Invalid Backup File',
          message: validation.error || 'The selected file is not a valid CoinVault backup schema.',
        });
        return;
      }

      setPendingRestore(validation.data);
    } catch (err: any) {
      setNoticeModal({ title: 'Import Error', message: err?.message || 'Failed to read backup file.' });
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Profile Header */}
      <Card style={styles.profileCard} variant="surface">
        <View style={styles.profileRow}>
          <View
            style={[
              styles.avatarCircle,
              { backgroundColor: colors.elevated, borderColor: colors.primary },
            ]}
          >
            <Ionicons name="shield-checkmark" size={32} color={colors.primary} />
          </View>
          <View style={styles.profileText}>
            <Text style={[styles.profileName, { color: colors.text }]}>Numismatic Curator</Text>
            <Text style={[styles.profileRole, { color: colors.primary }]}>
              Local-First Private Vault
            </Text>
          </View>
        </View>
      </Card>

      {/* Appearance */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>APPEARANCE</Text>
      <Card style={styles.settingCard} variant="surface">
        <Text style={[styles.subLabel, { color: colors.textMuted }]}>VAULT THEME</Text>
        <View style={[styles.rowToggle, { backgroundColor: colors.elevated }]}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              themeMode === 'dark' && { backgroundColor: colors.primaryDark },
            ]}
            onPress={() => setThemeMode('dark')}
          >
            <Text
              style={[
                styles.toggleText,
                { color: themeMode === 'dark' ? '#FFFFFF' : colors.textMuted },
                themeMode === 'dark' && { fontWeight: '700' },
              ]}
            >
              Obsidian Dark
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              themeMode === 'light' && { backgroundColor: colors.primaryDark },
            ]}
            onPress={() => setThemeMode('light')}
          >
            <Text
              style={[
                styles.toggleText,
                { color: themeMode === 'light' ? '#FFFFFF' : colors.textMuted },
                themeMode === 'light' && { fontWeight: '700' },
              ]}
            >
              Archival Light
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Currency & Units */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        CURRENCY & LOCALIZATION
      </Text>
      <Card style={styles.settingCard} variant="surface">
        <Text style={[styles.subLabel, { color: colors.textMuted }]}>
          PORTFOLIO VALUATION CURRENCY
        </Text>
        <View style={styles.currencyRow}>
          {currencies.map((c) => {
            const isActive = currency === c;
            return (
              <TouchableOpacity
                key={c}
                style={[
                  styles.currencyChip,
                  {
                    backgroundColor: isActive ? colors.primaryDark : colors.elevated,
                    borderColor: isActive ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setCurrency(c)}
              >
                <Text
                  style={[
                    styles.currencyChipText,
                    { color: isActive ? '#FFFFFF' : colors.text },
                  ]}
                >
                  {c}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Text style={[styles.subLabel, { color: colors.textMuted }]}>MEASUREMENT UNITS</Text>
        <View style={[styles.rowToggle, { backgroundColor: colors.elevated }]}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              unitSystem === 'metric' && { backgroundColor: colors.primaryDark },
            ]}
            onPress={() => setUnitSystem('metric')}
          >
            <Text
              style={[
                styles.toggleText,
                { color: unitSystem === 'metric' ? '#FFFFFF' : colors.textMuted },
                unitSystem === 'metric' && { fontWeight: '700' },
              ]}
            >
              Metric (mm, grams)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              unitSystem === 'imperial' && { backgroundColor: colors.primaryDark },
            ]}
            onPress={() => setUnitSystem('imperial')}
          >
            <Text
              style={[
                styles.toggleText,
                { color: unitSystem === 'imperial' ? '#FFFFFF' : colors.textMuted },
                unitSystem === 'imperial' && { fontWeight: '700' },
              ]}
            >
              Imperial (in, troy oz)
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Bullion Spot Prices */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        BULLION SPOT INDEX (USD / GRAM)
      </Text>
      <Card style={styles.settingCard} variant="surface">
        <View style={styles.spotGrid}>
          {(['gold', 'silver', 'platinum', 'palladium', 'copper'] as const).map((metal) => (
            <View key={metal} style={styles.spotItem}>
              <Text style={[styles.subLabel, { color: colors.textMuted }]}>
                {metal.toUpperCase()} ($/G)
              </Text>
              <TextInput
                style={[
                  styles.spotInput,
                  {
                    backgroundColor: colors.elevated,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                value={spotDrafts[metal]}
                onChangeText={(t) => setSpotDrafts((prev) => ({ ...prev, [metal]: t }))}
                keyboardType="decimal-pad"
              />
            </View>
          ))}
        </View>
        <View style={styles.spotActions}>
          <Button
            title="Reset Defaults"
            size="sm"
            variant="outline"
            onPress={resetSpotPrices}
            style={{ flex: 1, marginRight: Spacing.sm }}
          />
          <Button
            title="Save Spot Prices"
            size="sm"
            onPress={handleSaveSpotPrices}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      {/* Grading Standard */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        DEFAULT GRADING SYSTEM
      </Text>
      <Card style={styles.settingCard} variant="surface">
        {gradingSystems.map((gs) => {
          const isSelected = defaultGradingSystem === gs.key;
          return (
            <TouchableOpacity
              key={gs.key}
              style={styles.radioRow}
              onPress={() => setDefaultGradingSystem(gs.key)}
            >
              <Ionicons
                name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={isSelected ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.radioLabel,
                  { color: isSelected ? colors.text : colors.textSecondary },
                  isSelected && { fontWeight: '600' },
                ]}
              >
                {gs.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </Card>

      {/* AI Provider */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        AI IDENTIFICATION ENGINE
      </Text>
      <Card style={styles.settingCard} variant="surface">
        <View style={[styles.rowToggle, { backgroundColor: colors.elevated }]}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              aiProvider === 'mock' && { backgroundColor: colors.primaryDark },
            ]}
            onPress={() => setAIProvider('mock')}
          >
            <Text
              style={[
                styles.toggleText,
                { color: aiProvider === 'mock' ? '#FFFFFF' : colors.textMuted },
                aiProvider === 'mock' && { fontWeight: '700' },
              ]}
            >
              Offline Demo
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              aiProvider === 'gemini' && { backgroundColor: colors.primaryDark },
            ]}
            onPress={() => setAIProvider('gemini')}
          >
            <Text
              style={[
                styles.toggleText,
                { color: aiProvider === 'gemini' ? '#FFFFFF' : colors.textMuted },
                aiProvider === 'gemini' && { fontWeight: '700' },
              ]}
            >
              Gemini 2.5 Flash
            </Text>
          </TouchableOpacity>
        </View>

        {aiProvider === 'gemini' && (
          <View style={[styles.apiKeySection, { borderTopColor: colors.border }]}>
            <Text style={[styles.subLabel, { color: colors.textMuted }]}>
              GEMINI MULTIMODAL API KEY
            </Text>
            <View style={styles.apiKeyInputRow}>
              <TextInput
                style={[
                  styles.apiKeyInput,
                  {
                    backgroundColor: colors.elevated,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                value={apiKeyInput}
                onChangeText={setApiKeyInput}
                placeholder="Paste Google AI Studio API Key..."
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showKey}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={[
                  styles.eyeBtn,
                  { backgroundColor: colors.elevated, borderColor: colors.border },
                ]}
                onPress={() => setShowKey((v) => !v)}
              >
                <Ionicons
                  name={showKey ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
            <View style={styles.apiActionsRow}>
              <Button
                title="Save Key"
                size="sm"
                onPress={handleSaveApiKey}
                style={{ flex: 1, marginRight: Spacing.sm }}
              />
              <Button
                title={isTestingKey ? 'Testing...' : 'Test Connection'}
                size="sm"
                variant="outline"
                onPress={handleTestApiKey}
                loading={isTestingKey}
                disabled={isTestingKey}
                style={{ flex: 1 }}
              />
            </View>
            <Text style={[styles.apiKeyNotice, { color: colors.textMuted }]}>
              API keys are stored securely via on-device Keystore/Keychain and sent directly to Google Gemini.
            </Text>
          </View>
        )}
      </Card>

      {/* Data Export & Backup */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        COLLECTION BACKUP & EXPORT
      </Text>
      <Card style={styles.settingCard} variant="surface">
        <TouchableOpacity
          style={styles.menuRow}
          onPress={handleExportJson}
          disabled={isExporting}
        >
          <View style={[styles.menuIconWrapper, { backgroundColor: colors.elevated }]}>
            <Ionicons name="cloud-download-outline" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: colors.text }]}>
              Export Full Collection Backup (JSON)
            </Text>
            <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
              Complete relational backup including valuations, conditions & AI history
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <TouchableOpacity
          style={styles.menuRow}
          onPress={handleExportCsv}
          disabled={isExporting}
        >
          <View style={[styles.menuIconWrapper, { backgroundColor: colors.elevated }]}>
            <Ionicons name="document-text-outline" size={20} color={colors.info} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: colors.text }]}>
              Export Collection Spreadsheet (CSV)
            </Text>
            <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
              Tabular format for Excel or Google Sheets
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <TouchableOpacity style={styles.menuRow} onPress={handleImportBackup}>
          <View style={[styles.menuIconWrapper, { backgroundColor: colors.elevated }]}>
            <Ionicons name="cloud-upload-outline" size={20} color={colors.success} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: colors.text }]}>
              Restore Collection from Backup
            </Text>
            <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
              Validate and import a previously exported CoinVault JSON backup
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      </Card>

      <View style={styles.aboutFooter}>
        <Text style={[styles.aboutTitle, { color: colors.primary }]}>CoinVault Numismatics</Text>
        <Text style={[styles.aboutVersion, { color: colors.textMuted }]}>
          Version 1.0.0 (Local-First Architecture)
        </Text>
        <Text style={[styles.aboutLegal, { color: colors.textMuted }]}>
          Data persists strictly on-device in SQLite. AI attributions and condition estimates are advisory collector aids.
        </Text>
      </View>

      <ActionModal
        visible={noticeModal !== null}
        title={noticeModal?.title || ''}
        message={noticeModal?.message}
        onClose={() => setNoticeModal(null)}
        actions={[{ label: 'OK', variant: 'primary', onPress: () => {} }]}
      />

      <ActionModal
        visible={pendingRestore !== null}
        title="Confirm Collection Restore"
        message={
          pendingRestore
            ? `This backup contains ${pendingRestore.specimens.length} specimens and ${pendingRestore.coin_types.length} coin types. Merge with or overwrite your current vault?`
            : ''
        }
        onClose={() => setPendingRestore(null)}
        actions={[
          {
            label: 'Merge (Keep Existing)',
            variant: 'primary',
            onPress: () => {
              if (!pendingRestore) return;
              const res = jsonBackupService.restoreBackup(pendingRestore, false);
              loadSpecimens();
              loadTags();
              setNoticeModal({
                title: 'Restore Complete',
                message: `Merged ${res.specimensRestored} specimen(s) into your vault.`,
              });
            },
          },
          {
            label: 'Overwrite Current Vault',
            variant: 'danger',
            onPress: () => {
              if (!pendingRestore) return;
              const res = jsonBackupService.restoreBackup(pendingRestore, true);
              loadSpecimens();
              loadTags();
              setNoticeModal({
                title: 'Vault Overwritten',
                message: `Restored ${res.specimensRestored} specimen(s).`,
              });
            },
          },
          { label: 'Cancel', variant: 'cancel', onPress: () => {} },
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  profileCard: { padding: Spacing.md, marginBottom: Spacing.md },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileText: { marginLeft: Spacing.md },
  profileName: { ...Typography.title },
  profileRole: { ...Typography.caption, marginTop: 2 },
  sectionHeader: { ...Typography.micro, letterSpacing: 0.8, marginBottom: Spacing.xs, marginLeft: 4 },
  settingCard: { padding: Spacing.md, marginBottom: Spacing.md },
  subLabel: { ...Typography.micro, letterSpacing: 0.6, marginBottom: Spacing.xs },
  currencyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  currencyChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  currencyChipText: { ...Typography.caption, fontWeight: '600' },
  divider: { height: 1, marginVertical: Spacing.md },
  rowToggle: { flexDirection: 'row', borderRadius: BorderRadius.md, padding: 3 },
  toggleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: BorderRadius.sm },
  toggleText: { ...Typography.caption },
  spotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  spotItem: { width: '47%', marginBottom: Spacing.xs },
  spotInput: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    fontSize: 14,
  },
  spotActions: { flexDirection: 'row', marginTop: Spacing.sm },
  radioRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  radioLabel: { ...Typography.body, marginLeft: Spacing.sm },
  apiKeySection: { marginTop: Spacing.md, paddingTop: Spacing.sm, borderTopWidth: 1 },
  apiKeyInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  apiKeyInput: {
    flex: 1,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    fontSize: 14,
  },
  eyeBtn: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  apiActionsRow: { flexDirection: 'row', marginTop: Spacing.sm },
  apiKeyNotice: { ...Typography.micro, marginTop: 6 },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  menuIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  menuTitle: { ...Typography.caption, fontWeight: '600' },
  menuSub: { ...Typography.micro, marginTop: 2 },
  aboutFooter: { alignItems: 'center', paddingVertical: Spacing.lg },
  aboutTitle: { ...Typography.subtitle },
  aboutVersion: { ...Typography.micro, marginTop: 2 },
  aboutLegal: {
    ...Typography.micro,
    textAlign: 'center',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.xl,
    lineHeight: 14,
  },
});

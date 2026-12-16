import { resetDatabaseForTesting } from '../db/nodeAdapter';
import { getDatabase } from '../db/client';
import { useSettingsStore, convertCurrency } from '../stores/settingsStore';
import { useScanStore } from '../stores/scanStore';
import { valuationEngine } from '../services/valuation/valuationEngine';
import { coinGradingService, parseSheldonGrade } from '../services/ai/gradingProvider';
import { specimenIngestionService } from '../services/specimen/specimenIngestionService';
import { coinTypeRepository } from '../db/repositories/coinTypeRepository';
import { specimenRepository } from '../db/repositories/specimenRepository';
import { identificationRepository } from '../db/repositories/identificationRepository';
import { jsonBackupService } from '../services/export/jsonBackup';
import { GeminiCoinIdentificationProvider } from '../services/ai/geminiProvider';

describe('CoinVault Revamp Core Guarantees', () => {
  beforeEach(() => {
    resetDatabaseForTesting();
    useSettingsStore.setState({
      currency: 'USD',
      currencySymbol: '$',
      unitSystem: 'metric',
      themeMode: 'dark',
      defaultGradingSystem: 'sheldon_70',
      aiProvider: 'mock',
      geminiApiKey: '',
    });
    useScanStore.getState().clearScan();
  });

  test('persists user settings across reloads via SQLite app_settings', () => {
    const store = useSettingsStore.getState();
    store.setCurrency('EUR');
    store.setThemeMode('light');
    store.setUnitSystem('imperial');
    store.setAIProvider('gemini');
    store.setSpotPrice('gold', 92.5);

    // Reset in-memory Zustand state, then reload from SQLite
    useSettingsStore.setState({
      currency: 'USD',
      currencySymbol: '$',
      themeMode: 'dark',
      unitSystem: 'metric',
      aiProvider: 'mock',
    });

    useSettingsStore.getState().loadPersistedSettings();
    const reloaded = useSettingsStore.getState();

    expect(reloaded.currency).toBe('EUR');
    expect(reloaded.currencySymbol).toBe('€');
    expect(reloaded.themeMode).toBe('light');
    expect(reloaded.unitSystem).toBe('imperial');
    expect(reloaded.aiProvider).toBe('gemini');
    expect(reloaded.spotPrices.gold).toBe(92.5);
  });

  test('converts currencies cleanly instead of just changing symbols', () => {
    const usdToEur = convertCurrency(100, 'USD', 'EUR');
    expect(usdToEur).toBeCloseTo(92, 1);

    const eurBackToUsd = convertCurrency(usdToEur, 'EUR', 'USD');
    expect(eurBackToUsd).toBeCloseTo(100, 1);
  });

  test('valuationEngine does not fabricate melt value when weight is missing or coin is plated', async () => {
    const unknownWeight = await valuationEngine.estimate({
      coinType: 'Gold Coin',
      country: 'France',
      denomination: '20 Francs',
      metal: 'Gold (.900)',
      weightG: null,
      grade: 'VF20',
      currency: 'USD',
    });
    expect(unknownWeight.meltValue).toBeNull();

    const plated = await valuationEngine.estimate({
      coinType: 'Commemorative',
      country: 'United Kingdom',
      denomination: '1 Crown',
      metal: 'Silver-plated Copper',
      weightG: 28,
      grade: 'MS63',
      currency: 'USD',
    });
    expect(plated.meltValue).toBeNull();
  });

  test('ingestion persists melt_value and numismatic_premium to valuation_records', async () => {
    const spec = await specimenIngestionService.ingest({
      coinType: {
        country: 'United Kingdom',
        denomination: '1 Sovereign',
        year_start: 1890,
        year_end: 1890,
        metal: 'Gold (.9167 / 22K)',
        weight_g: 7.988,
      },
      specimen: {
        user_grade: 'MS63',
      },
    });

    expect(spec.latest_valuation).toBeDefined();
    expect(spec.latest_valuation?.melt_value).toBeGreaterThan(500);
    expect(spec.latest_valuation?.numismatic_premium).toBeGreaterThanOrEqual(0);
  });

  test('gradingProvider maps grades accurately without fake eagle descriptions', async () => {
    const parsedMs65 = parseSheldonGrade('MS65');
    expect(parsedMs65.min).toBe(65);

    const cond = await coinGradingService.assess({
      obverseImageUri: '',
      coinType: '1 Rupee',
      metal: 'Nickel',
      userGrade: 'MS65',
    });

    expect(cond.estimatedGrade).toBe('MS65');
    expect(cond.numericalGradeMin).toBe(65);
    expect(cond.observations.some((o) => o.observation.toLowerCase().includes('eagle'))).toBe(false);
  });

  test('scanStore never silently falls back to mock when Gemini has no key', async () => {
    useSettingsStore.getState().setAIProvider('gemini');
    useSettingsStore.setState({ geminiApiKey: '' });

    await useScanStore.getState().setObverseImage('file:///mock/obv.jpg');
    const result = await useScanStore.getState().runIdentification();

    expect(result).toBeNull();
    expect(useScanStore.getState().errorMessage).toContain('no API key is set');
  });

  test('scanStore tracks obverse and reverse quality independently', async () => {
    await useScanStore.getState().setObverseImage('file:///mock/obv.jpg');
    await useScanStore.getState().setReverseImage('file:///mock/rev.jpg');

    expect(useScanStore.getState().obverseQuality).not.toBeNull();
    expect(useScanStore.getState().reverseQuality).not.toBeNull();

    await useScanStore.getState().setReverseImage(null);
    expect(useScanStore.getState().obverseQuality).not.toBeNull();
    expect(useScanStore.getState().reverseQuality).toBeNull();
  });

  test('jsonBackupService restores coin_images and identification_records on roundtrip', async () => {
    const spec = await specimenIngestionService.ingestFromScanResult(
      'file:///tmp/obv.jpg',
      'file:///tmp/rev.jpg',
      {
        country: 'India',
        denomination: '1 Rupee',
        year: 1947,
        metal: 'Nickel',
      },
      {
        country: 'India',
        denomination: '1 Rupee',
        year: 1947,
        ruler: 'George VI',
        mint: 'Bombay',
        metal: 'Nickel',
        coin_type: '1947 1 Rupee',
        shape: 'Round',
        edge_type: 'Security',
        catalog_references: ['KM# 559'],
        confidence: { overall: 0.94, country: 0.98, denomination: 0.95, year: 0.92 },
        alternative_identifications: [],
        uncertain_attributes: [],
      },
      'AU55',
      40,
      'Test backup',
      'Gemini 2.5 Flash'
    );

    const backup = jsonBackupService.createBackup();
    expect(backup.coin_images.length).toBe(2);
    expect(backup.identification_records.length).toBe(1);

    resetDatabaseForTesting();
    const res = jsonBackupService.restoreBackup(backup, true);
    expect(res.success).toBe(true);

    const db = getDatabase();
    const imgCount = db.getFirstSync<{ c: number }>('SELECT COUNT(*) as c FROM coin_images;')?.c ?? 0;
    const idRecs = identificationRepository.getBySpecimenId(spec.id);
    const restoredSpec = specimenRepository.getById(spec.id);

    expect(imgCount).toBe(2);
    expect(idRecs.length).toBe(1);
    expect(restoredSpec?.latest_valuation).toBeDefined();
  });

  test('geminiProvider parses markdown-fenced JSON and visual condition assessment', async () => {
    const originalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '```json\n' +
                    JSON.stringify({
                      country: 'United States',
                      denomination: '1 Dollar',
                      year: 1921,
                      ruler: 'Republic',
                      mint: 'Philadelphia',
                      metal: 'Silver (.900)',
                      coin_type: '1921 Morgan Dollar',
                      shape: 'Round',
                      edge_type: 'Reeded',
                      catalog_references: ['KM# 110'],
                      confidence: { overall: 0.95, country: 0.99, denomination: 0.97, year: 0.96 },
                      alternative_identifications: [],
                      uncertain_attributes: [],
                      condition_assessment: {
                        estimated_grade: 'MS63',
                        numerical_grade_min: 62,
                        numerical_grade_max: 64,
                        confidence: 0.81,
                        summary: 'Frosty mint luster with light cheek contact marks.',
                        observations: [
                          {
                            category: 'luster',
                            observation: 'Strong cartwheel luster visible across fields.',
                            severity: 'minor',
                          },
                        ],
                      },
                    }) +
                    '\n```',
                },
              ],
            },
          },
        ],
      }),
    } as any);

    try {
      const provider = new GeminiCoinIdentificationProvider('test-key');
      const result = await provider.identify({ obverseImageUri: 'file:///mock/morgan.jpg' });
      expect(result.country).toBe('United States');
      expect(result.condition_assessment?.estimated_grade).toBe('MS63');
      expect(result.condition_assessment?.observations.length).toBe(1);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

import { create } from 'zustand';
import { CoinIdentificationResult, IdentificationInput } from '../services/ai/types';
import { QualityAssessment } from '../components/QualityIndicator';
import { imageQualityService } from '../services/ai/imageQuality';
import { mockIdentificationProvider } from '../services/ai/mockProvider';
import { GeminiCoinIdentificationProvider } from '../services/ai/geminiProvider';
import { useSettingsStore } from './settingsStore';
import { specimenIngestionService } from '../services/specimen/specimenIngestionService';
import { Specimen } from '../db/schema';

export type ScanStep =
  | 'idle'
  | 'capturing_obverse'
  | 'capturing_reverse'
  | 'analyzing'
  | 'ready_to_confirm'
  | 'error';

export interface ScanState {
  step: ScanStep;
  obverseImageUri: string | null;
  reverseImageUri: string | null;
  obverseQuality: QualityAssessment | null;
  reverseQuality: QualityAssessment | null;
  qualityAssessment: QualityAssessment | null;
  identificationResult: CoinIdentificationResult | null;
  editableAttributes: Partial<CoinIdentificationResult>;
  usedProviderName: string | null;
  isAnalyzing: boolean;
  errorMessage: string | null;

  setObverseImage: (uri: string | null) => Promise<void>;
  setReverseImage: (uri: string | null) => Promise<void>;
  clearScan: () => void;
  updateEditableAttribute: <K extends keyof CoinIdentificationResult>(
    key: K,
    value: CoinIdentificationResult[K]
  ) => void;
  selectAlternative: (alternativeIndex: number) => void;
  runIdentification: (userHints?: {
    countryHint?: string;
    yearHint?: number;
    sampleCoinId?: string;
  }) => Promise<CoinIdentificationResult | null>;
  confirmAndSaveSpecimen: (
    userGrade?: string,
    purchasePrice?: number,
    notes?: string,
    tagIds?: string[]
  ) => Promise<Specimen | null>;
  saveAsUnidentifiedSpecimen: (notes?: string) => Promise<Specimen | null>;
}

function combineQuality(
  obv: QualityAssessment | null,
  rev: QualityAssessment | null
): QualityAssessment | null {
  if (!obv && !rev) return null;
  if (obv && !rev) return obv;
  if (!obv && rev) return rev;
  if (!obv || !rev) return null;

  return {
    blurScore: Math.min(obv.blurScore, rev.blurScore),
    lightingScore: Math.min(obv.lightingScore, rev.lightingScore),
    framingScore: Math.min(obv.framingScore, rev.framingScore),
    isAcceptable: obv.isAcceptable && rev.isAcceptable,
    issues: Array.from(new Set([...obv.issues, ...rev.issues])),
  };
}

export const useScanStore = create<ScanState>((set, get) => ({
  step: 'idle',
  obverseImageUri: null,
  reverseImageUri: null,
  obverseQuality: null,
  reverseQuality: null,
  qualityAssessment: null,
  identificationResult: null,
  editableAttributes: {},
  usedProviderName: null,
  isAnalyzing: false,
  errorMessage: null,

  setObverseImage: async (uri: string | null) => {
    if (!uri) {
      const rev = get().reverseQuality;
      set({
        obverseImageUri: null,
        obverseQuality: null,
        qualityAssessment: combineQuality(null, rev),
        errorMessage: null,
      });
      return;
    }
    set({ obverseImageUri: uri, errorMessage: null });
    const assessment = await imageQualityService.assessQuality(uri);
    set({
      obverseQuality: assessment,
      qualityAssessment: combineQuality(assessment, get().reverseQuality),
    });
  },

  setReverseImage: async (uri: string | null) => {
    if (!uri) {
      const obv = get().obverseQuality;
      set({
        reverseImageUri: null,
        reverseQuality: null,
        qualityAssessment: combineQuality(obv, null),
      });
      return;
    }
    set({ reverseImageUri: uri, errorMessage: null });
    const assessment = await imageQualityService.assessQuality(uri);
    set({
      reverseQuality: assessment,
      qualityAssessment: combineQuality(get().obverseQuality, assessment),
    });
  },

  clearScan: () => {
    set({
      step: 'idle',
      obverseImageUri: null,
      reverseImageUri: null,
      obverseQuality: null,
      reverseQuality: null,
      qualityAssessment: null,
      identificationResult: null,
      editableAttributes: {},
      usedProviderName: null,
      isAnalyzing: false,
      errorMessage: null,
    });
  },

  updateEditableAttribute: (key, value) => {
    set((state) => ({
      editableAttributes: {
        ...state.editableAttributes,
        [key]: value,
      },
    }));
  },

  selectAlternative: (index: number) => {
    const result = get().identificationResult;
    if (!result || !result.alternative_identifications[index]) return;

    const alt = result.alternative_identifications[index];
    set((state) => ({
      editableAttributes: {
        ...state.editableAttributes,
        country: alt.country,
        denomination: alt.denomination,
        year: alt.year,
        coin_type: alt.coin_type,
      },
    }));
  },

  runIdentification: async (userHints) => {
    const { obverseImageUri, reverseImageUri } = get();
    if (!obverseImageUri) {
      set({ errorMessage: 'Please capture or select an obverse photograph of the coin.' });
      return null;
    }

    const settings = useSettingsStore.getState();

    // Never silently fall back to fake mock attribution when the user explicitly chose Gemini
    if (settings.aiProvider === 'gemini' && !settings.geminiApiKey.trim()) {
      set({
        isAnalyzing: false,
        step: 'error',
        errorMessage:
          'Gemini Vision is active, but no API key is set. Add your Gemini API key in Profile Settings or switch to Offline Catalog Demo.',
      });
      return null;
    }

    set({ isAnalyzing: true, errorMessage: null, step: 'analyzing' });

    try {
      const usingGemini = settings.aiProvider === 'gemini';
      const provider = usingGemini
        ? new GeminiCoinIdentificationProvider(settings.geminiApiKey)
        : mockIdentificationProvider;
      const providerLabel = usingGemini ? 'Gemini 2.5 Flash' : 'Offline Catalog Demo';

      const input: IdentificationInput = {
        obverseImageUri,
        reverseImageUri,
        userHints,
      };

      const result = await provider.identify(input);

      set({
        identificationResult: result,
        editableAttributes: { ...result },
        usedProviderName: providerLabel,
        isAnalyzing: false,
        step: 'ready_to_confirm',
      });

      return result;
    } catch (err: any) {
      console.error('Scan identification failed:', err);
      set({
        isAnalyzing: false,
        errorMessage:
          err.message || 'Failed to identify coin. You can still save it as an unidentified specimen.',
        step: 'error',
      });
      return null;
    }
  },

  confirmAndSaveSpecimen: async (userGrade, purchasePrice, notes, tagIds) => {
    const {
      obverseImageUri,
      reverseImageUri,
      editableAttributes,
      identificationResult,
      usedProviderName,
    } = get();
    if (!obverseImageUri) return null;

    try {
      const providerName = usedProviderName || 'Offline Catalog Demo';

      const specimen = await specimenIngestionService.ingestFromScanResult(
        obverseImageUri,
        reverseImageUri,
        editableAttributes,
        identificationResult,
        userGrade,
        purchasePrice,
        notes,
        providerName,
        tagIds
      );

      get().clearScan();
      return specimen;
    } catch (err: any) {
      console.error('Failed to confirm and save specimen:', err);
      set({ errorMessage: err.message || 'Failed to save specimen.' });
      return null;
    }
  },

  saveAsUnidentifiedSpecimen: async (notes) => {
    const { obverseImageUri, reverseImageUri } = get();
    if (!obverseImageUri) return null;

    try {
      const specimen = await specimenIngestionService.ingestUnidentified(
        obverseImageUri,
        reverseImageUri,
        notes
      );

      get().clearScan();
      return specimen;
    } catch (err: any) {
      console.error('Failed to save unidentified specimen:', err);
      return null;
    }
  },
}));

import { create } from 'zustand';
import { secureStorage } from '../services/security/secureStorage';
import { settingsRepository } from '../db/repositories/settingsRepository';

export type Currency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' | 'CAD' | 'AUD' | 'CHF';
export type UnitSystem = 'metric' | 'imperial';
export type ThemeMode = 'dark' | 'light';
export type GradingStandard = 'sheldon_70' | 'european' | 'adjectival';
export type AIProviderType = 'mock' | 'gemini';

export interface SpotPricesPerGram {
  gold: number;
  silver: number;
  platinum: number;
  palladium: number;
  copper: number;
}

export interface SettingsState {
  currency: Currency;
  currencySymbol: string;
  unitSystem: UnitSystem;
  themeMode: ThemeMode;
  defaultGradingSystem: GradingStandard;
  aiProvider: AIProviderType;
  geminiApiKey: string;
  hasSeenOnboarding: boolean;
  isKeyLoaded: boolean;
  spotPrices: SpotPricesPerGram;

  setCurrency: (currency: Currency) => void;
  setUnitSystem: (unitSystem: UnitSystem) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setDefaultGradingSystem: (standard: GradingStandard) => void;
  setAIProvider: (provider: AIProviderType) => void;
  setGeminiApiKey: (key: string) => Promise<void>;
  setSpotPrice: (metal: keyof SpotPricesPerGram, pricePerGram: number) => void;
  resetSpotPrices: () => void;
  loadPersistedSettings: () => void;
  loadSecureSettings: () => Promise<void>;
  formatPrice: (amount: number | null | undefined, sourceCurrency?: string) => string;
  formatWeight: (grams: number | null | undefined) => string;
  formatDiameter: (mm: number | null | undefined) => string;
}

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  JPY: '¥',
  CAD: 'CA$',
  AUD: 'AU$',
  CHF: 'CHF ',
};

// Reference exchange rates relative to 1 USD (used for local offline portfolio conversion)
export const CURRENCY_RATES_FROM_USD: Record<Currency, number> = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.79,
  INR: 84.5,
  JPY: 152.0,
  CAD: 1.39,
  AUD: 1.54,
  CHF: 0.88,
};

export function convertCurrency(
  amount: number,
  fromCurrency: string = 'USD',
  toCurrency: Currency = 'USD'
): number {
  const from = (fromCurrency || 'USD').toUpperCase() as Currency;
  const to = (toCurrency || 'USD').toUpperCase() as Currency;
  if (from === to) return amount;

  const fromRate = CURRENCY_RATES_FROM_USD[from] ?? 1.0;
  const toRate = CURRENCY_RATES_FROM_USD[to] ?? 1.0;
  const usdAmount = amount / fromRate;
  return usdAmount * toRate;
}

export function formatAmountInCurrency(
  amount: number | null | undefined,
  displayCurrency: Currency,
  sourceCurrency?: string
): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return '—';
  }
  const converted = sourceCurrency
    ? convertCurrency(amount, sourceCurrency, displayCurrency)
    : amount;
  const symbol = CURRENCY_SYMBOLS[displayCurrency] || '$';
  const isZeroDecimalCurrency = displayCurrency === 'JPY';
  const rounded = isZeroDecimalCurrency ? Math.round(converted) : converted;

  return `${symbol}${rounded.toLocaleString(undefined, {
    minimumFractionDigits: isZeroDecimalCurrency || Math.abs(rounded % 1) < 0.005 ? 0 : 2,
    maximumFractionDigits: isZeroDecimalCurrency ? 0 : 2,
  })}`;
}

export const DEFAULT_SPOT_PRICES: SpotPricesPerGram = {
  gold: 85.0,     // ~$2,644 / troy oz (USD)
  silver: 1.05,   // ~$32.66 / troy oz (USD)
  platinum: 31.0,
  palladium: 33.0,
  copper: 0.01,
};

const VALID_CURRENCIES: Currency[] = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'CHF'];

export const useSettingsStore = create<SettingsState>((set, get) => ({
  currency: 'USD',
  currencySymbol: '$',
  unitSystem: 'metric',
  themeMode: 'dark',
  defaultGradingSystem: 'sheldon_70',
  aiProvider: 'mock',
  geminiApiKey: '',
  hasSeenOnboarding: true,
  isKeyLoaded: false,
  spotPrices: { ...DEFAULT_SPOT_PRICES },

  setCurrency: (currency: Currency) => {
    set({ currency, currencySymbol: CURRENCY_SYMBOLS[currency] || '$' });
    settingsRepository.set('currency', currency);
  },

  setUnitSystem: (unitSystem: UnitSystem) => {
    set({ unitSystem });
    settingsRepository.set('unitSystem', unitSystem);
  },

  setThemeMode: (themeMode: ThemeMode) => {
    set({ themeMode });
    settingsRepository.set('themeMode', themeMode);
  },

  setDefaultGradingSystem: (defaultGradingSystem: GradingStandard) => {
    set({ defaultGradingSystem });
    settingsRepository.set('defaultGradingSystem', defaultGradingSystem);
  },

  setAIProvider: (aiProvider: AIProviderType) => {
    set({ aiProvider });
    settingsRepository.set('aiProvider', aiProvider);
  },

  setGeminiApiKey: async (geminiApiKey: string) => {
    const trimmed = geminiApiKey.trim();
    set({ geminiApiKey: trimmed });
    try {
      if (trimmed) {
        await secureStorage.setItem('gemini_api_key', trimmed);
      } else {
        await secureStorage.deleteItem('gemini_api_key');
      }
    } catch (err) {
      console.warn('Failed to persist Gemini API key to secure storage:', err);
    }
  },

  setSpotPrice: (metal, pricePerGram) => {
    const sanitized = Number.isFinite(pricePerGram) ? Math.max(0, pricePerGram) : 0;
    const nextSpot = {
      ...get().spotPrices,
      [metal]: sanitized,
    };
    set({ spotPrices: nextSpot });
    settingsRepository.set('spotPrices', nextSpot);
  },

  resetSpotPrices: () => {
    const defaults = { ...DEFAULT_SPOT_PRICES };
    set({ spotPrices: defaults });
    settingsRepository.set('spotPrices', defaults);
  },

  loadPersistedSettings: () => {
    const saved = settingsRepository.getAll();
    const updates: Partial<SettingsState> = {};

    if (typeof saved.currency === 'string' && VALID_CURRENCIES.includes(saved.currency as Currency)) {
      const c = saved.currency as Currency;
      updates.currency = c;
      updates.currencySymbol = CURRENCY_SYMBOLS[c];
    }
    if (saved.unitSystem === 'metric' || saved.unitSystem === 'imperial') {
      updates.unitSystem = saved.unitSystem;
    }
    if (saved.themeMode === 'dark' || saved.themeMode === 'light') {
      updates.themeMode = saved.themeMode;
    }
    if (
      saved.defaultGradingSystem === 'sheldon_70' ||
      saved.defaultGradingSystem === 'european' ||
      saved.defaultGradingSystem === 'adjectival'
    ) {
      updates.defaultGradingSystem = saved.defaultGradingSystem;
    }
    if (saved.aiProvider === 'mock' || saved.aiProvider === 'gemini') {
      updates.aiProvider = saved.aiProvider;
    }
    if (saved.spotPrices && typeof saved.spotPrices === 'object') {
      const sp = saved.spotPrices as Partial<SpotPricesPerGram>;
      updates.spotPrices = {
        gold: typeof sp.gold === 'number' && sp.gold >= 0 ? sp.gold : DEFAULT_SPOT_PRICES.gold,
        silver: typeof sp.silver === 'number' && sp.silver >= 0 ? sp.silver : DEFAULT_SPOT_PRICES.silver,
        platinum: typeof sp.platinum === 'number' && sp.platinum >= 0 ? sp.platinum : DEFAULT_SPOT_PRICES.platinum,
        palladium: typeof sp.palladium === 'number' && sp.palladium >= 0 ? sp.palladium : DEFAULT_SPOT_PRICES.palladium,
        copper: typeof sp.copper === 'number' && sp.copper >= 0 ? sp.copper : DEFAULT_SPOT_PRICES.copper,
      };
    }

    if (Object.keys(updates).length > 0) {
      set(updates);
    }
  },

  loadSecureSettings: async () => {
    try {
      const storedKey = await secureStorage.getItem('gemini_api_key');
      if (storedKey) {
        set({ geminiApiKey: storedKey, isKeyLoaded: true });
        return;
      }
    } catch (err) {
      console.warn('Failed to load Gemini API key from secure storage:', err);
    }
    set({ isKeyLoaded: true });
  },

  formatPrice: (amount: number | null | undefined, sourceCurrency?: string) => {
    return formatAmountInCurrency(amount, get().currency, sourceCurrency);
  },

  formatWeight: (grams: number | null | undefined) => {
    if (grams === null || grams === undefined || isNaN(grams)) return '—';
    if (get().unitSystem === 'imperial') {
      const troyOz = grams / 31.1034768;
      return `${troyOz.toFixed(3)} oz t`;
    }
    return `${grams} g`;
  },

  formatDiameter: (mm: number | null | undefined) => {
    if (mm === null || mm === undefined || isNaN(mm)) return '—';
    if (get().unitSystem === 'imperial') {
      const inches = mm / 25.4;
      return `${inches.toFixed(2)} in`;
    }
    return `${mm} mm`;
  },
}));

import { CoinValuationProvider } from '../ai/providerInterface';
import { ValuationInput, ValuationOutput } from '../ai/types';
import {
  useSettingsStore,
  DEFAULT_SPOT_PRICES,
  convertCurrency,
  Currency,
} from '../../stores/settingsStore';
import { parseSheldonGrade } from '../ai/gradingProvider';

function parseMetalPurity(metalRaw: string): {
  baseMetal: 'gold' | 'silver' | 'platinum' | 'palladium' | 'copper' | null;
  purity: number;
  isPlatedOrClad: boolean;
} {
  const m = metalRaw.toLowerCase();
  const isPlatedOrClad =
    m.includes('plated') || m.includes('clad') || m.includes('filled') || m.includes('wash');

  let baseMetal: 'gold' | 'silver' | 'platinum' | 'palladium' | 'copper' | null = null;
  if (m.includes('gold') || m.includes('electrum')) baseMetal = 'gold';
  else if (m.includes('silver') || m.includes('billon')) baseMetal = 'silver';
  else if (m.includes('platinum')) baseMetal = 'platinum';
  else if (m.includes('palladium')) baseMetal = 'palladium';
  else if (m.includes('copper') || m.includes('bronze')) baseMetal = 'copper';

  // Explicit decimal purity (e.g. .9167, .900, .925, 0.999)
  const decimalMatch = m.match(/0?\.(\d{3,4})/);
  if (decimalMatch) {
    const parsed = parseFloat(`0.${decimalMatch[1]}`);
    if (parsed > 0 && parsed <= 1) {
      return { baseMetal, purity: parsed, isPlatedOrClad };
    }
  }

  // Percentage purity (e.g. 98%, 91.6%)
  const pctMatch = m.match(/(\d{2}(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    const parsed = parseFloat(pctMatch[1]) / 100;
    if (parsed > 0 && parsed <= 1) {
      return { baseMetal, purity: parsed, isPlatedOrClad };
    }
  }

  if (m.includes('24k') || m.includes('fine')) return { baseMetal, purity: 0.999, isPlatedOrClad };
  if (m.includes('22k')) return { baseMetal, purity: 0.9167, isPlatedOrClad };
  if (m.includes('18k')) return { baseMetal, purity: 0.75, isPlatedOrClad };
  if (m.includes('sterling')) return { baseMetal, purity: 0.925, isPlatedOrClad };
  if (m.includes('billon')) return { baseMetal, purity: 0.40, isPlatedOrClad };
  if (m.includes('electrum')) return { baseMetal, purity: 0.55, isPlatedOrClad };

  switch (baseMetal) {
    case 'gold':
      return { baseMetal, purity: 0.90, isPlatedOrClad };
    case 'silver':
      return { baseMetal, purity: 0.90, isPlatedOrClad };
    case 'platinum':
    case 'palladium':
      return { baseMetal, purity: 0.95, isPlatedOrClad };
    case 'copper':
      return { baseMetal, purity: 0.95, isPlatedOrClad };
    default:
      return { baseMetal: null, purity: 0, isPlatedOrClad };
  }
}

function getGradeMultiplier(gradeStr?: string | null): number {
  const { min } = parseSheldonGrade(gradeStr);
  if (min >= 68) return 5.5;
  if (min >= 65) return 3.5;
  if (min >= 63) return 2.6;
  if (min >= 60) return 2.1;
  if (min >= 58) return 1.8;
  if (min >= 50) return 1.5;
  if (min >= 40) return 1.25;
  if (min >= 20) return 1.0;
  if (min >= 12) return 0.78;
  return 0.55;
}

function getBaseNumismaticUsd(input: ValuationInput): { baseUsd: number; confidence: number } {
  const coinTypeLower = `${input.coinType || ''} ${input.denomination || ''}`.toLowerCase();
  const countryLower = (input.country || '').toLowerCase();
  const year = input.year;

  if (coinTypeLower.includes('double eagle') || coinTypeLower.includes('saint-gaudens')) {
    return { baseUsd: 2650, confidence: 0.85 };
  }
  if (coinTypeLower.includes('mohur')) {
    return { baseUsd: 1650, confidence: 0.78 };
  }
  if (coinTypeLower.includes('athenian') || coinTypeLower.includes('owl') || coinTypeLower.includes('tetradrachm')) {
    return { baseUsd: 680, confidence: 0.76 };
  }
  if (coinTypeLower.includes('denarius')) {
    return { baseUsd: 220, confidence: 0.75 };
  }
  if (coinTypeLower.includes('sovereign')) {
    return { baseUsd: 640, confidence: 0.86 };
  }
  if (coinTypeLower.includes('20 franc') || coinTypeLower.includes('vreneli') || coinTypeLower.includes('rooster')) {
    return { baseUsd: 520, confidence: 0.85 };
  }
  if (coinTypeLower.includes('8 reales') || coinTypeLower.includes('pillar') || coinTypeLower.includes('piece of eight')) {
    return { baseUsd: 380, confidence: 0.78 };
  }
  if (coinTypeLower.includes('meiji') || (countryLower.includes('japan') && coinTypeLower.includes('1 yen'))) {
    return { baseUsd: 185, confidence: 0.78 };
  }
  if (coinTypeLower.includes('morgan')) {
    return { baseUsd: 55, confidence: 0.84 };
  }
  if (countryLower.includes('india') && coinTypeLower.includes('rupee')) {
    return year && year <= 1947 ? { baseUsd: 28, confidence: 0.80 } : { baseUsd: 12, confidence: 0.76 };
  }

  // Age-tier baseline when no specific series match exists
  if (year !== null && year !== undefined) {
    if (year < 500) return { baseUsd: 180, confidence: 0.62 };
    if (year < 1600) return { baseUsd: 120, confidence: 0.62 };
    if (year < 1850) return { baseUsd: 65, confidence: 0.65 };
    if (year < 1965) return { baseUsd: 22, confidence: 0.68 };
  }

  return { baseUsd: 15, confidence: 0.58 };
}

export class NumismaticValuationEngine implements CoinValuationProvider {
  providerName = 'CoinVault Algorithmic Numismatic Valuation Engine';

  async estimate(input: ValuationInput): Promise<ValuationOutput> {
    const currency = ((input.currency || 'USD').toUpperCase()) as Currency;
    const metal = input.metal || '';
    const weight = typeof input.weightG === 'number' && input.weightG > 0 ? input.weightG : null;

    let spotPrices = DEFAULT_SPOT_PRICES;
    try {
      const storePrices = useSettingsStore.getState().spotPrices;
      if (storePrices) {
        spotPrices = storePrices;
      }
    } catch {
      spotPrices = DEFAULT_SPOT_PRICES;
    }

    // 1. Intrinsic Precious Metal Bullion Value (Melt Value) — only when actual weight is known & non-plated
    const { baseMetal, purity, isPlatedOrClad } = parseMetalPurity(metal);
    let meltValueUsd: number | null = null;

    if (weight !== null && !isPlatedOrClad && baseMetal && baseMetal !== 'copper') {
      const spotPerGramUsd = spotPrices[baseMetal];
      if (spotPerGramUsd > 0 && purity > 0) {
        meltValueUsd = Math.round(weight * purity * spotPerGramUsd * 100) / 100;
      }
    }

    // 2. Baseline Numismatic Value scaled by Grade Multiplier (in USD)
    const gradeMultiplier = getGradeMultiplier(input.grade);
    const { baseUsd, confidence } = getBaseNumismaticUsd(input);
    const numismaticCenterUsd = baseUsd * gradeMultiplier;

    // Total center value is at least melt + modest bullion liquidity floor if melt applies
    const calculatedCenterUsd = meltValueUsd !== null
      ? Math.max(numismaticCenterUsd, meltValueUsd * 1.08)
      : numismaticCenterUsd;

    const meltValue = meltValueUsd !== null ? Math.round(convertCurrency(meltValueUsd, 'USD', currency) * 100) / 100 : null;
    const centerInCurrency = convertCurrency(calculatedCenterUsd, 'USD', currency);
    const minVal = Math.max(1, Math.round(centerInCurrency * 0.85));
    const maxVal = Math.max(minVal + 1, Math.round(centerInCurrency * 1.18));
    const numismaticPremium =
      meltValue !== null ? Math.max(0, Math.round((centerInCurrency - meltValue) * 100) / 100) : null;

    const caveats = [
      'Estimated range is computed from your configured bullion spot prices, recorded grade multiplier, and baseline series rarity.',
      weight === null && (baseMetal === 'gold' || baseMetal === 'silver' || baseMetal === 'platinum')
        ? 'Coin weight is not specified, so intrinsic bullion melt value could not be calculated. Add weight (grams) for accurate melt valuation.'
        : 'Intrinsic metal melt value and collector numismatic premium are tracked separately. Rare dates, mint marks, toning, and PCGS/NGC slabs can command higher premiums.',
      'Dealer buy-back bids are typically 20–30% below retail collector ask estimates.',
    ];

    return {
      estimatedValueMin: minVal,
      estimatedValueMax: maxVal,
      currency,
      valuationType:
        meltValue !== null && meltValue >= centerInCurrency * 0.75
          ? 'intrinsic_metal'
          : 'numismatic_market',
      meltValue,
      numismaticPremium,
      confidence,
      source: 'CoinVault Algorithmic Numismatic Valuation Model (Grade & Bullion Index)',
      valuationDate: new Date().toISOString().split('T')[0],
      comparableSales: [],
      caveats,
    };
  }
}

export const valuationEngine = new NumismaticValuationEngine();

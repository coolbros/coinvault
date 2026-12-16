import { CoinIdentificationProvider } from './providerInterface';
import {
  IdentificationInput,
  CoinIdentificationResult,
  CoinIdentificationResultSchema,
} from './types';
import { SEED_COIN_TYPES } from '../../db/seedData';

export class MockCoinIdentificationProvider implements CoinIdentificationProvider {
  providerName = 'Offline Catalog Demo Matcher';

  async identify(input: IdentificationInput): Promise<CoinIdentificationResult> {
    await new Promise((resolve) => setTimeout(resolve, 450));

    const sampleId = input.userHints?.sampleCoinId;
    const countryHint = input.userHints?.countryHint?.trim().toLowerCase();
    const yearHint = input.userHints?.yearHint;

    let match = SEED_COIN_TYPES[0];

    if (sampleId) {
      const byId = SEED_COIN_TYPES.find((c) => c.id === sampleId);
      if (byId) match = byId;
    } else if (countryHint && yearHint !== undefined && !Number.isNaN(yearHint)) {
      const exactBoth = SEED_COIN_TYPES.find(
        (c) =>
          c.country.toLowerCase().includes(countryHint) &&
          c.year_start <= yearHint &&
          c.year_end >= yearHint
      );
      const byCountry = SEED_COIN_TYPES.find((c) => c.country.toLowerCase().includes(countryHint));
      if (exactBoth) match = exactBoth;
      else if (byCountry) match = byCountry;
    } else if (countryHint) {
      const found = SEED_COIN_TYPES.find(
        (c) =>
          c.country.toLowerCase().includes(countryHint) ||
          c.coin_series.toLowerCase().includes(countryHint) ||
          c.denomination.toLowerCase().includes(countryHint)
      );
      if (found) match = found;
    } else if (yearHint !== undefined && !Number.isNaN(yearHint)) {
      const found = SEED_COIN_TYPES.find(
        (c) => c.year_start <= yearHint && c.year_end >= yearHint
      );
      if (found) match = found;
    }

    const hasBothSides = !!input.reverseImageUri;
    const overallConfidence = hasBothSides ? 0.90 : 0.76;
    const yearConfidence = hasBothSides ? 0.88 : 0.68;

    const uncertainAttrs: string[] = [];
    if (!hasBothSides) {
      uncertainAttrs.push('mint_mark', 'reverse_legend');
    }
    if (!sampleId && !countryHint && yearHint === undefined) {
      uncertainAttrs.push('offline_demo_match');
    }

    const otherCandidates = SEED_COIN_TYPES.filter((c) => c.id !== match.id)
      .slice(0, 2)
      .map((alt, idx) => ({
        country: alt.country,
        denomination: alt.denomination,
        year: alt.year_start,
        coin_type: `${alt.country} ${alt.denomination} (${alt.coin_series})`,
        confidence: idx === 0 ? 0.22 : 0.14,
        distinguishing_features: `${alt.metal} • ${alt.historical_period}`,
      }));

    const matchedYear =
      yearHint !== undefined && !Number.isNaN(yearHint) && yearHint >= match.year_start && yearHint <= match.year_end
        ? yearHint
        : match.year_start;

    const result: CoinIdentificationResult = {
      country: match.country,
      denomination: match.denomination,
      year: matchedYear,
      year_start: match.year_start,
      year_end: match.year_end,
      currency: match.denomination.includes('Rupee')
        ? 'Rupee'
        : match.denomination.includes('Dollar')
        ? 'Dollar'
        : match.denomination.includes('Franc')
        ? 'Franc'
        : match.denomination.includes('Yen')
        ? 'Yen'
        : 'Standard Currency',
      issuing_authority: match.ruler || match.country,
      ruler: match.ruler || null,
      mint: match.mint ? match.mint.split(/[,/]/)[0].trim() : null,
      mint_mark: null,
      metal: match.metal,
      coin_type: `${match.country} ${match.denomination} (${matchedYear > 0 ? matchedYear : `${Math.abs(matchedYear)} BCE`})`,
      coin_series: match.coin_series,
      historical_period: match.historical_period,
      shape: match.shape,
      edge_type: match.edge_type,
      diameter_mm: match.diameter_mm,
      weight_g: match.weight_g,
      obverse_description: match.obverse_description,
      reverse_description: match.reverse_description,
      catalog_references: match.catalog_references,
      confidence: {
        overall: overallConfidence,
        country: 0.92,
        denomination: 0.90,
        year: yearConfidence,
        mint: hasBothSides ? 0.75 : 0.40,
        metal: 0.90,
        series: 0.88,
      },
      alternative_identifications: otherCandidates,
      uncertain_attributes: uncertainAttrs,
      numismatic_notes:
        'Offline Catalog Demo match (local reference data). Review and edit attributes before saving, or enable Gemini Vision in Profile Settings for live photo recognition.',
      condition_assessment: null,
    };

    return CoinIdentificationResultSchema.parse(result);
  }
}

export const mockIdentificationProvider = new MockCoinIdentificationProvider();

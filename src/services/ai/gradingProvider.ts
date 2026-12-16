import { CoinGradingProvider } from './providerInterface';
import { CoinGradingInput, ConditionAssessmentOutput } from './types';

interface GradeScaleEntry {
  code: string;
  min: number;
  max: number;
  label: string;
  criteria: string;
}

const GRADE_SCALE: GradeScaleEntry[] = [
  { code: 'MS70', min: 70, max: 70, label: 'Perfect Uncirculated', criteria: 'No post-production imperfections at 5x magnification; full original luster.' },
  { code: 'MS65', min: 65, max: 69, label: 'Gem Uncirculated', criteria: 'Strong mint luster with only minor, scattered contact marks.' },
  { code: 'MS63', min: 63, max: 64, label: 'Choice Uncirculated', criteria: 'Unworn devices with moderate contact marks in the fields.' },
  { code: 'MS60', min: 60, max: 62, label: 'Mint State / Uncirculated', criteria: 'No trace of circulation wear; may show bag marks or subdued luster.' },
  { code: 'AU58', min: 58, max: 59, label: 'Choice About Uncirculated', criteria: 'Slightest friction on the highest design points with nearly full mint luster.' },
  { code: 'AU55', min: 55, max: 57, label: 'About Uncirculated', criteria: 'Light friction on high points; at least half of original mint luster remains.' },
  { code: 'AU50', min: 50, max: 54, label: 'About Uncirculated', criteria: 'Trace wear across highest reliefs with residual luster around legends and protected areas.' },
  { code: 'XF45', min: 45, max: 49, label: 'Choice Extremely Fine', criteria: 'Light wear on high points only; all major design details remain crisp.' },
  { code: 'XF40', min: 40, max: 44, label: 'Extremely Fine', criteria: 'Moderate wear on high points with sharp, well-defined lettering and design lines.' },
  { code: 'VF30', min: 30, max: 39, label: 'Choice Very Fine', criteria: 'Moderate even wear on high surfaces; all major features and legends clearly legible.' },
  { code: 'VF20', min: 20, max: 29, label: 'Very Fine', criteria: 'Moderate wear across design highs; recessed features remain distinct.' },
  { code: 'F12', min: 12, max: 19, label: 'Fine', criteria: 'Even overall wear; major legends and primary outlines remain clear.' },
  { code: 'VG8', min: 8, max: 11, label: 'Very Good', criteria: 'Well worn; main design elements are visible but flat in areas.' },
  { code: 'G4', min: 4, max: 7, label: 'Good', criteria: 'Heavily worn; primary outlines and rim are legible with flat interior details.' },
];

export function parseSheldonGrade(rawGrade?: string | null): GradeScaleEntry {
  const normalized = (rawGrade || '').trim().toUpperCase();
  if (!normalized || normalized === 'UNGRADED') {
    return {
      code: 'VF20',
      min: 20,
      max: 29,
      label: 'Collector Baseline (Unverified)',
      criteria: 'No specific grade entered; recorded at baseline Fine/Very Fine reference tier.',
    };
  }

  // Extract numeric portion if present (e.g. MS65, AU55, PF68, F15)
  const numMatch = normalized.match(/(\d{1,2})/);
  if (numMatch) {
    const num = Math.max(1, Math.min(70, parseInt(numMatch[1], 10)));
    const entry = GRADE_SCALE.find((g) => num >= g.min && num <= g.max) || GRADE_SCALE[6];
    return {
      ...entry,
      code: normalized,
      min: num,
      max: num,
    };
  }

  if (normalized.includes('UNC') || normalized.includes('MINT') || normalized === 'FDC' || normalized === 'BU') {
    return GRADE_SCALE[2]; // MS63
  }
  if (normalized.startsWith('AU') || normalized.includes('ABOUT UNC')) {
    return GRADE_SCALE[5]; // AU55
  }
  if (normalized.startsWith('XF') || normalized.startsWith('EF') || normalized.includes('EXTREMELY')) {
    return GRADE_SCALE[8]; // XF40
  }
  if (normalized.startsWith('VF') || normalized.includes('VERY FINE')) {
    return GRADE_SCALE[10]; // VF20
  }
  if (normalized.startsWith('VG') || normalized.includes('VERY GOOD')) {
    return GRADE_SCALE[12]; // VG8
  }
  if (normalized.startsWith('F') || normalized === 'FINE') {
    return GRADE_SCALE[11]; // F12
  }
  if (normalized.startsWith('G') || normalized === 'GOOD') {
    return GRADE_SCALE[13]; // G4
  }

  return GRADE_SCALE[6]; // AU50 fallback
}

const DISCLAIMER =
  'ADVISORY NOTICE: Automated or collector-recorded condition assessments are reference estimates only and do NOT replace certified encapsulation by accredited grading services (PCGS, NGC, ANACS).';

export class LocalCoinGradingProvider implements CoinGradingProvider {
  providerName = 'CoinVault Numismatic Grading Reference';

  async assess(input: CoinGradingInput): Promise<ConditionAssessmentOutput> {
    const gradingSystem = input.gradingSystem || 'sheldon_70';

    // If Gemini Vision provided real visual observations from the coin photos, use them honestly
    if (input.aiCondition) {
      const ai = input.aiCondition;
      const numMin = Math.max(1, Math.min(70, Math.round(ai.numerical_grade_min)));
      const numMax = Math.max(numMin, Math.min(70, Math.round(ai.numerical_grade_max)));
      return {
        gradingSystem,
        estimatedGrade: ai.estimated_grade,
        estimatedGradeMin: `${ai.estimated_grade}`,
        estimatedGradeMax: `${ai.estimated_grade}`,
        numericalGradeMin: numMin,
        numericalGradeMax: numMax,
        observations: ai.observations,
        confidence: ai.confidence,
        explanation: ai.summary,
        disclaimer: DISCLAIMER,
      };
    }

    // Otherwise, derive an honest scale mapping from the collector-entered grade without fabricating visual observations
    const mapped = parseSheldonGrade(input.userGrade);
    const hasPhotos = Boolean(input.obverseImageUri || input.reverseImageUri);

    return {
      gradingSystem,
      estimatedGrade: mapped.code,
      estimatedGradeMin: mapped.code,
      estimatedGradeMax: mapped.code,
      numericalGradeMin: mapped.min,
      numericalGradeMax: mapped.max,
      observations: [
        {
          category: 'wear',
          observation: `${mapped.label} (Sheldon ${mapped.min}${mapped.max !== mapped.min ? `–${mapped.max}` : ''}): ${mapped.criteria}`,
          severity: 'minor',
        },
        ...(hasPhotos
          ? []
          : [
              {
                category: 'surface' as const,
                observation: 'No surface photographs attached; grade reflects collector-recorded tier.',
                severity: 'minor' as const,
              },
            ]),
      ],
      confidence: input.userGrade ? 0.75 : 0.45,
      explanation: `Recorded under ${
        gradingSystem === 'sheldon_70'
          ? 'Sheldon 1–70 Scale'
          : gradingSystem === 'european'
          ? 'European Descriptive Scale'
          : 'Adjectival Scale'
      } as ${mapped.code} (${mapped.label}).`,
      disclaimer: DISCLAIMER,
    };
  }
}

export const coinGradingService = new LocalCoinGradingProvider();

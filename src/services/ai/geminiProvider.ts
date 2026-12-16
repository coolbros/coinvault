import * as FileSystem from 'expo-file-system/legacy';
import { CoinIdentificationProvider } from './providerInterface';
import {
  IdentificationInput,
  CoinIdentificationResult,
  CoinIdentificationResultSchema,
} from './types';
import { imageProcessor } from '../image/imageProcessor';

export class GeminiAuthError extends Error {
  constructor(message = 'Gemini API key is invalid or unauthorized (401). Please verify your API key in Settings.') {
    super(message);
    this.name = 'GeminiAuthError';
  }
}

export class GeminiRateLimitError extends Error {
  constructor(message = 'Gemini API rate limit or quota exceeded (429). Please wait a moment before analyzing another coin.') {
    super(message);
    this.name = 'GeminiRateLimitError';
  }
}

export class GeminiServiceError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = 'GeminiServiceError';
  }
}

export class GeminiParsingError extends Error {
  constructor(message: string, public readonly rawText?: string) {
    super(message);
    this.name = 'GeminiParsingError';
  }
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

async function imageUriToInlineData(uri: string): Promise<{ mimeType: string; data: string }> {
  const optimizedUri = await imageProcessor.prepareForInference(uri);

  if (optimizedUri.startsWith('data:')) {
    const commaIdx = optimizedUri.indexOf(',');
    const meta = commaIdx >= 0 ? optimizedUri.slice(0, commaIdx) : '';
    const data = commaIdx >= 0 ? optimizedUri.slice(commaIdx + 1) : '';
    const mimeType = meta.split(':')[1]?.split(';')[0] || 'image/jpeg';
    return { mimeType, data };
  }

  if (optimizedUri.startsWith('blob:') || optimizedUri.startsWith('http://') || optimizedUri.startsWith('https://')) {
    const res = await fetch(optimizedUri);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const data = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
    return { mimeType: 'image/jpeg', data };
  }

  const base64 = await FileSystem.readAsStringAsync(optimizedUri, {
    encoding: 'base64',
  });
  return { mimeType: 'image/jpeg', data: base64 };
}

export class GeminiCoinIdentificationProvider implements CoinIdentificationProvider {
  providerName = 'Google Gemini 2.5 Flash Multimodal Vision API';
  private apiKey: string;
  private timeoutMs: number;
  private model: string;

  constructor(apiKey: string, timeoutMs = 30000, model = 'gemini-2.5-flash') {
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
    this.model = model;
  }

  setApiKey(key: string) {
    this.apiKey = key;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    const key = this.apiKey.trim();
    if (!key) {
      return { ok: false, message: 'No API key provided.' };
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}`;
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'x-goog-api-key': key,
        },
        signal: controller.signal,
      });
      if (response.ok) {
        return { ok: true, message: `Connected to ${this.model} successfully.` };
      }
      if (response.status === 401 || response.status === 403) {
        return { ok: false, message: 'API key rejected (unauthorized). Verify your Google AI Studio key.' };
      }
      return { ok: false, message: `API responded with status ${response.status}.` };
    } catch (err: any) {
      return { ok: false, message: err.message || 'Network check failed.' };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async identify(input: IdentificationInput): Promise<CoinIdentificationResult> {
    if (!this.apiKey || !this.apiKey.trim()) {
      throw new GeminiAuthError(
        'Gemini API Key is not configured. Please enter your Gemini API key in Settings or switch to Offline Demo mode.'
      );
    }

    const parts: any[] = [];

    const systemPrompt = `You are a world-class numismatic computer vision expert.
Identify the physical coin shown in the provided photograph(s) and assess its visible preservation/condition.
Follow strict numismatic rules:
1. Never invent catalog references or mint marks. If not clearly visible or established, return null or empty array.
2. Return confidence scores between 0.0 and 1.0 for each attribute.
3. If only one side (e.g. obverse) is provided, acknowledge that mint mark or reverse details might be uncertain.
4. For condition_assessment, describe ONLY surface wear, luster, strike, scratches, or cleaning indicators actually visible in the photograph(s). If glare or blur prevents judging a feature, state that explicitly.
5. For ancient BCE dates, use negative integers (e.g. -440 for 440 BCE).
6. Output strictly valid JSON matching this schema:
{
  "country": string,
  "denomination": string,
  "year": number or null,
  "year_start": number or null,
  "year_end": number or null,
  "currency": string or null,
  "issuing_authority": string or null,
  "ruler": string or null,
  "mint": string or null,
  "mint_mark": string or null,
  "metal": string or null,
  "coin_type": string,
  "coin_series": string or null,
  "historical_period": string or null,
  "shape": string,
  "edge_type": string,
  "diameter_mm": number or null,
  "weight_g": number or null,
  "obverse_description": string or null,
  "reverse_description": string or null,
  "catalog_references": string[],
  "confidence": {
    "overall": number,
    "country": number,
    "denomination": number,
    "year": number,
    "mint": number,
    "metal": number,
    "series": number
  },
  "alternative_identifications": [
    {
      "country": string,
      "denomination": string,
      "year": number or null,
      "coin_type": string,
      "confidence": number,
      "distinguishing_features": string
    }
  ],
  "uncertain_attributes": string[],
  "numismatic_notes": string or null,
  "condition_assessment": {
    "estimated_grade": string,
    "numerical_grade_min": number,
    "numerical_grade_max": number,
    "confidence": number,
    "summary": string,
    "observations": [
      {
        "category": "wear" | "luster" | "surface" | "scratches" | "cleaning" | "strike",
        "observation": string,
        "severity": "minor" | "moderate" | "significant"
      }
    ]
  }
}`;

    parts.push({ text: systemPrompt });

    if (input.userHints && (input.userHints.countryHint || input.userHints.yearHint || input.userHints.notes)) {
      parts.push({
        text: `Collector hints: Country=${input.userHints.countryHint || 'none'}, Year=${input.userHints.yearHint ?? 'none'}, Notes=${input.userHints.notes || 'none'}`,
      });
    }

    try {
      const obverseInline = await imageUriToInlineData(input.obverseImageUri);
      parts.push({ inlineData: obverseInline });

      if (input.reverseImageUri) {
        const reverseInline = await imageUriToInlineData(input.reverseImageUri);
        parts.push({ inlineData: reverseInline });
      }
    } catch (readErr) {
      throw new GeminiServiceError(
        `Failed to process coin photograph for AI identification: ${(readErr as Error).message}`
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey.trim(),
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
        signal: controller.signal,
      });
    } catch (fetchErr: any) {
      if (fetchErr.name === 'AbortError') {
        throw new GeminiServiceError(`Gemini API request timed out after ${this.timeoutMs / 1000} seconds. Check your internet connection.`);
      }
      throw new GeminiServiceError(`Network error communicating with Gemini API: ${fetchErr.message}`);
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 401 || response.status === 403) {
        throw new GeminiAuthError(`Gemini API key is invalid or unauthorized (${response.status}): ${errText}`);
      }
      if (response.status === 429) {
        throw new GeminiRateLimitError('Gemini API rate limit or quota exceeded (429). Please wait before trying again.');
      }
      if (response.status >= 500) {
        throw new GeminiServiceError(`Gemini vision service is temporarily unavailable (${response.status}). Please try again shortly.`, response.status);
      }
      throw new GeminiServiceError(`Gemini API error (${response.status}): ${errText}`, response.status);
    }

    let data: any;
    try {
      data = await response.json();
    } catch (jsonErr: any) {
      throw new GeminiParsingError(`Failed to parse Gemini response envelope as JSON: ${jsonErr.message}`);
    }

    const firstCandidate = data.candidates?.[0];
    if (firstCandidate?.finishReason === 'SAFETY') {
      throw new GeminiServiceError('Gemini blocked the response due to safety filters. Try retaking a clearer coin-only photo.');
    }

    const candidateText = firstCandidate?.content?.parts?.[0]?.text;
    if (!candidateText) {
      throw new GeminiParsingError('No identification candidates received from Gemini API.', JSON.stringify(data));
    }

    let parsedJson: any;
    try {
      parsedJson = JSON.parse(extractJsonText(candidateText));
    } catch (parseErr: any) {
      throw new GeminiParsingError(
        `Gemini returned malformed non-JSON text: ${parseErr.message}`,
        candidateText
      );
    }

    const validationResult = CoinIdentificationResultSchema.safeParse(parsedJson);
    if (!validationResult.success) {
      throw new GeminiParsingError(
        `Gemini numismatic identification schema validation failed: ${validationResult.error.message}`,
        candidateText
      );
    }

    return validationResult.data;
  }
}

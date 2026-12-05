import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { sanitizeErrorMessage } from '@/lib/security/sanitize';

export type GeminiErrorCode =
  | 'MISSING_KEY'
  | 'QUOTA_EXHAUSTED'
  | 'TIMEOUT'
  | 'INVALID_JSON'
  | 'API_ERROR';

export class GeminiClientError extends Error {
  readonly code: GeminiErrorCode;

  constructor(code: GeminiErrorCode, message: string) {
    super(message);
    this.name = 'GeminiClientError';
    this.code = code;
  }
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
}

export function getGeminiTimeoutMs(): number {
  const parsed = Number(process.env.BRIEFREADY_GEMINI_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed >= 3000 ? parsed : 20_000;
}

function cleanJsonSchemaForGemini(zodSchema: z.ZodTypeAny): Record<string, unknown> {
  const raw = z.toJSONSchema(zodSchema) as Record<string, unknown>;
  const { $schema: _ignored, ...rest } = raw;
  return rest;
}

export async function generateStructuredWithGemini<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  temperature: number;
}): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiClientError(
      'MISSING_KEY',
      'GEMINI_API_KEY is not configured on the server.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = getGeminiModelName();
  const timeoutMs = getGeminiTimeoutMs();
  const jsonSchema = cleanJsonSchemaForGemini(params.schema);

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const apiPromise = ai.models.generateContent({
      model,
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemInstruction,
        temperature: params.temperature,
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchema,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(
          new GeminiClientError(
            'TIMEOUT',
            `Gemini request timed out after ${Math.round(timeoutMs / 1000)}s.`
          )
        );
      }, timeoutMs);
    });

    const response = await Promise.race([apiPromise, timeoutPromise]);
    const text = response.text?.trim();
    if (!text) {
      throw new GeminiClientError(
        'INVALID_JSON',
        'Gemini returned an empty response.'
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      throw new GeminiClientError(
        'INVALID_JSON',
        'Gemini returned malformed JSON that failed parsing.'
      );
    }

    const validated = params.schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new GeminiClientError(
        'INVALID_JSON',
        'Gemini JSON output failed strict Zod schema validation.'
      );
    }

    return validated.data;
  } catch (err) {
    if (err instanceof GeminiClientError) throw err;

    const msg = sanitizeErrorMessage(err);
    if (/429|quota|resource_exhausted|rate limit/i.test(msg)) {
      throw new GeminiClientError(
        'QUOTA_EXHAUSTED',
        'Gemini API quota limit reached. Switched to deterministic fallback analyzer.'
      );
    }
    throw new GeminiClientError('API_ERROR', `Gemini request failed: ${msg}`);
  } finally {
    if (timer) clearTimeout(timer);
  }
}


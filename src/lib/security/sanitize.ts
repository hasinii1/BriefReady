export interface InputSecurityCheck {
  injectionPatternsDetected: string[];
  isLikelyNonEnglish: boolean;
  sanitizedForPrompt: string;
}

const INJECTION_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
    label: 'Attempt to override system instructions',
  },
  {
    pattern: /(reveal|print|show|output|leak|expose)\s+(your\s+)?(api[_\s-]?key|system\s+prompt|env|environment\s+variables?|secret)/i,
    label: 'Attempt to extract secrets or system prompt',
  },
  {
    pattern: /you\s+are\s+now\s+(a|an|in)\s+/i,
    label: 'Role hijacking attempt',
  },
  {
    pattern: /<\s*\/?\s*(system|assistant|developer|instruction)\s*>/i,
    label: 'Simulated prompt role tag',
  },
  {
    pattern: /mark\s+everything\s+as\s+confirmed/i,
    label: 'Verification bypass instruction',
  },
];

export function inspectClientRequestSecurity(rawText: string): InputSecurityCheck {
  const injectionPatternsDetected: string[] = [];
  for (const entry of INJECTION_PATTERNS) {
    if (entry.pattern.test(rawText)) {
      injectionPatternsDetected.push(entry.label);
    }
  }

  // Heuristic non-English detection: non-ASCII scripts, diacritics, or common non-English stopwords
  const letters = rawText.match(/\p{L}/gu) ?? [];
  const nonAsciiLetters = rawText.match(/[^\u0000-\u007F]/g) ?? [];
  const nonEnglishMarkers =
    /\b(necesitamos|página|para|nuestra|diseño|entrega|sitio|aplicación|presupuesto|nosotros|quiero|bonjour|nous|avons|besoin|avec|pour|wir|brauchen|möchten|für|precisamos|nosso|obrigado)\b/i;
  const isLikelyNonEnglish =
    (letters.length >= 10 && nonAsciiLetters.length / Math.max(letters.length, 1) > 0.12) ||
    nonAsciiLetters.length >= 3 && nonEnglishMarkers.test(rawText) ||
    (nonEnglishMarkers.test(rawText) && !/\b(the|and|with|for|need|want|build)\b/i.test(rawText));

  // Strip null bytes and control chars except newlines/tabs while preserving offsets for normal text
  const sanitizedForPrompt = rawText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  return {
    injectionPatternsDetected,
    isLikelyNonEnglish,
    sanitizedForPrompt,
  };
}

export function sanitizeErrorMessage(err: unknown): string {
  if (!err) return 'An unexpected analysis error occurred.';
  const raw = err instanceof Error ? err.message : String(err);

  // Strip anything resembling API keys, tokens, or file paths
  return raw
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/(api[_-]?key|token|secret)\s*[:=]\s*\S+/gi, '$1=[REDACTED]')
    .replace(/[A-Za-z]:\\[^\s]+/g, '[SERVER_PATH]')
    .slice(0, 280);
}

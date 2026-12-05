import type { DecisionType, FindingStatus } from '@/lib/validation/schemas';

export interface ValueVerificationResult {
  passed: boolean;
  finalStatus: FindingStatus;
  finalDecisionType: DecisionType;
  reasons: string[];
  unsupportedConcreteValues: string[];
  hedgedMarkersFound: string[];
}

const HEDGED_EXPRESSIONS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\baround\b/i, label: 'around' },
  { pattern: /\bapprox(?:imately)?\.?\b/i, label: 'approximately' },
  { pattern: /\bmaybe\b/i, label: 'maybe' },
  { pattern: /\bif possible\b/i, label: 'if possible' },
  { pattern: /\bwould be nice\b/i, label: 'would be nice' },
  { pattern: /\bnice to have\b/i, label: 'nice to have' },
  { pattern: /\ba few\b/i, label: 'a few' },
  { pattern: /\basap\b/i, label: 'ASAP' },
  { pattern: /\broughly\b/i, label: 'roughly' },
  { pattern: /\babout\b/i, label: 'about' },
  { pattern: /\bhopefully\b/i, label: 'hopefully' },
  { pattern: /\bprobably\b/i, label: 'probably' },
  { pattern: /\btentative(?:ly)?\b/i, label: 'tentative' },
  { pattern: /\bnot sure\b/i, label: 'not sure' },
  { pattern: /\bquickly\b/i, label: 'quickly' },
  { pattern: /\bsoon\b/i, label: 'soon' },
  { pattern: /\bsimilar to\b/i, label: 'similar to' },
  { pattern: /\bmodern\b/i, label: 'modern' },
  { pattern: /\bsimple\b/i, label: 'simple' },
  { pattern: /\battractive\b/i, label: 'attractive' },
  { pattern: /\bprofessional\b/i, label: 'professional' },
  { pattern: /\buser[- ]friendly\b/i, label: 'user-friendly' },
  { pattern: /\baffordable\b/i, label: 'affordable' },
  { pattern: /\bhigh[- ]quality\b/i, label: 'high quality' },
  { pattern: /~\s*\$?\d/i, label: '~' },
];

const EXCLUSION_PATTERNS = [
  /\bdo not\s+(?:need|want|include|add|require)\b/i,
  /\bdon't\s+(?:need|want|include|add|require)\b/i,
  /\bnot\s+(?:an?\s+)?(?:online\s+store|e-?commerce|shop|needed|required|included)\b/i,
  /\bno\s+(?:payment|login|account|mobile\s+app|store|e-?commerce|cms|admin)\b/i,
  /\bwithout\s+(?:payment|login|accounts?|e-?commerce)\b/i,
  /\bexclude[sd]?\b/i,
  /\bout of scope\b/i,
];

const CLIENT_RESPONSIBILITY_PATTERNS = [
  /\b(?:already\s+)?handled\s+by\s+us\b/i,
  /\bwe\s+(?:already\s+)?have\s+(?:our\s+own\s+)?(?:hosting|domain|logo|content|copy|photos|server)\b/i,
  /\bwe\s+will\s+(?:provide|supply|handle|manage|host)\b/i,
  /\bclient\s+(?:will\s+)?(?:provide|handle|host)\b/i,
  /\bwe'?ll\s+(?:provide|supply|handle|host)\b/i,
];

const NUMBER_WORD_MAP: Record<string, string[]> = {
  '0': ['zero'],
  '1': ['one'],
  '2': ['two'],
  '3': ['three'],
  '4': ['four'],
  '5': ['five'],
  '6': ['six'],
  '7': ['seven'],
  '8': ['eight'],
  '9': ['nine'],
  '10': ['ten'],
  '12': ['twelve'],
  '15': ['fifteen'],
  '20': ['twenty'],
  '25': ['twenty-five', 'twenty five'],
  '30': ['thirty'],
};

const MONTH_NAMES = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
];

function extractNormalizedNumbers(text: string): string[] {
  const matches = text.match(/\d[\d,.]*/g) ?? [];
  return matches.map((m) => m.replace(/,/g, '').replace(/\.$/, ''));
}

function quoteContainsNumber(quoteLower: string, numStr: string): boolean {
  const normalizedQuoteDigits = extractNormalizedNumbers(quoteLower);
  if (normalizedQuoteDigits.includes(numStr)) return true;

  // Check if numStr is a number word in quote (e.g., "five" -> "5")
  const words = NUMBER_WORD_MAP[numStr];
  if (words && words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(quoteLower))) {
    return true;
  }
  return false;
}

function extractMonths(text: string): string[] {
  const lower = text.toLowerCase();
  return MONTH_NAMES.filter((m) => new RegExp(`\\b${m}\\b`, 'i').test(lower));
}

export function detectDecisionTypeFromQuote(
  quoteText: string,
  proposedDecisionType: DecisionType
): DecisionType {
  if (EXCLUSION_PATTERNS.some((re) => re.test(quoteText))) {
    return 'explicitly_excluded';
  }
  if (CLIENT_RESPONSIBILITY_PATTERNS.some((re) => re.test(quoteText))) {
    return 'existing_responsibility';
  }
  return proposedDecisionType;
}

/**
 * Deterministic verification of proposed value against the verified quote.
 * Enforces Rules 4, 5, 6, 8:
 * - Never promotes above `proposedStatus` (`confirmed` -> `unclear` -> `missing`).
 * - Every number/date in a confirmed value must be present in its quote.
 * - Hedged/approximate/vague expressions cannot remain `confirmed` (except explicit exclusions).
 */
export function verifyValueAgainstQuote(params: {
  proposedStatus: FindingStatus;
  proposedDecisionType: DecisionType;
  proposedValue: string | null;
  quoteText: string | null;
  quoteVerified: boolean;
}): ValueVerificationResult {
  const reasons: string[] = [];
  const unsupportedConcreteValues: string[] = [];
  const hedgedMarkersFound: string[] = [];

  if (!params.quoteVerified || !params.quoteText) {
    return {
      passed: false,
      finalStatus: params.proposedStatus === 'missing' ? 'missing' : 'unclear',
      finalDecisionType:
        params.proposedStatus === 'missing' ? 'unresolved' : params.proposedDecisionType,
      reasons: ['Cannot confirm a finding without a verified supporting quote.'],
      unsupportedConcreteValues: [],
      hedgedMarkersFound: [],
    };
  }

  const detectedDecisionType = detectDecisionTypeFromQuote(
    params.quoteText,
    params.proposedDecisionType
  );

  // If already unclear or missing, never promote up!
  if (params.proposedStatus !== 'confirmed') {
    return {
      passed: true,
      finalStatus: params.proposedStatus,
      finalDecisionType:
        params.proposedStatus === 'missing' ? 'unresolved' : detectedDecisionType,
      reasons: [],
      unsupportedConcreteValues: [],
      hedgedMarkersFound: [],
    };
  }

  // Confirmed item must have a non-empty value
  if (!params.proposedValue || !params.proposedValue.trim()) {
    return {
      passed: false,
      finalStatus: 'unclear',
      finalDecisionType: 'unresolved',
      reasons: ['Proposed confirmed finding has an empty value; demoted to unclear.'],
      unsupportedConcreteValues: [],
      hedgedMarkersFound: [],
    };
  }

  const quoteLower = params.quoteText.toLowerCase();

  // Check hedged/approximate/vague markers in quote (unless it's a clear explicit exclusion)
  if (detectedDecisionType !== 'explicitly_excluded') {
    for (const marker of HEDGED_EXPRESSIONS) {
      if (marker.pattern.test(params.quoteText)) {
        hedgedMarkersFound.push(marker.label);
      }
    }
  }

  if (hedgedMarkersFound.length > 0) {
    reasons.push(
      `Quote contains hedged or subjective phrasing (${hedgedMarkersFound.join(', ')}); cannot be confirmed as an exact requirement.`
    );
  }

  // Rule 4: Every number and date in a confirmed value must be supported by its quote
  const valueNumbers = extractNormalizedNumbers(params.proposedValue);
  for (const num of valueNumbers) {
    if (!quoteContainsNumber(quoteLower, num)) {
      unsupportedConcreteValues.push(num);
    }
  }

  const valueMonths = extractMonths(params.proposedValue);
  for (const m of valueMonths) {
    const shortM = m.slice(0, 3);
    if (!new RegExp(`\\b${shortM}`, 'i').test(quoteLower)) {
      unsupportedConcreteValues.push(m);
    }
  }

  if (unsupportedConcreteValues.length > 0) {
    reasons.push(
      `Proposed confirmed value contains concrete numbers or dates (${unsupportedConcreteValues.join(', ')}) not found in the quote.`
    );
  }

  const shouldDemote = hedgedMarkersFound.length > 0 || unsupportedConcreteValues.length > 0;

  return {
    passed: !shouldDemote,
    finalStatus: shouldDemote ? 'unclear' : 'confirmed',
    finalDecisionType: shouldDemote ? 'unresolved' : detectedDecisionType,
    reasons,
    unsupportedConcreteValues,
    hedgedMarkersFound,
  };
}

import type { QuoteSpan } from '@/lib/validation/schemas';

export interface QuoteVerificationResult {
  verified: boolean;
  quote: QuoteSpan | null;
  reason: string;
}

/**
 * Normalizes smart quotes/dashes and collapses consecutive whitespace while maintaining
 * an index map back to the original string character positions.
 */
function buildNormalizedIndexMap(original: string): {
  normalized: string;
  toOriginalIndex: number[];
} {
  const chars: string[] = [];
  const toOriginalIndex: number[] = [];

  let prevWasSpace = false;

  for (let i = 0; i < original.length; i++) {
    let ch = original[i];

    // Normalize curly quotes and typographic dashes
    if (ch === '\u2018' || ch === '\u2019' || ch === '\u2032') ch = "'";
    else if (ch === '\u201C' || ch === '\u201D' || ch === '\u2033') ch = '"';
    else if (ch === '\u2013' || ch === '\u2014') ch = '-';
    else if (ch === '\u00A0') ch = ' ';

    const isSpace = /\s/.test(ch);
    if (isSpace) {
      if (!prevWasSpace && chars.length > 0) {
        chars.push(' ');
        toOriginalIndex.push(i);
      }
      prevWasSpace = true;
    } else {
      chars.push(ch);
      toOriginalIndex.push(i);
      prevWasSpace = false;
    }
  }

  // Trim trailing space if any
  if (chars.length > 0 && chars[chars.length - 1] === ' ') {
    chars.pop();
    toOriginalIndex.pop();
  }

  return {
    normalized: chars.join(''),
    toOriginalIndex,
  };
}

function normalizeCandidate(text: string): string {
  return text
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findAllOccurrences(haystack: string, needle: string): number[] {
  if (!needle) return [];
  const indices: number[] = [];
  let fromIndex = 0;
  while (fromIndex <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, fromIndex);
    if (idx === -1) break;
    indices.push(idx);
    fromIndex = idx + 1;
  }
  return indices;
}

/**
 * Verifies that a proposed quote exists verbatim (or under harmless whitespace/quote-mark
 * normalization) in `originalRequest`, and maps the verified offsets back to `originalRequest`.
 * Supports multiple occurrences by preferring an unused span when `usedRanges` is supplied.
 */
export function verifyQuoteInRequest(
  originalRequest: string,
  proposedQuoteText: string,
  usedRanges: Array<{ start: number; end: number }> = []
): QuoteVerificationResult {
  const trimmed = proposedQuoteText.trim();
  if (!trimmed) {
    return {
      verified: false,
      quote: null,
      reason: 'Proposed quote is empty.',
    };
  }

  // 1. Exact substring match (case-sensitive first, then case-insensitive exact)
  let exactMatches = findAllOccurrences(originalRequest, trimmed);
  if (exactMatches.length === 0) {
    const lowerReq = originalRequest.toLowerCase();
    const lowerNeedle = trimmed.toLowerCase();
    exactMatches = findAllOccurrences(lowerReq, lowerNeedle);
  }

  if (exactMatches.length > 0) {
    const chosenStart = pickPreferredOffset(exactMatches, trimmed.length, usedRanges);
    const chosenEnd = chosenStart + trimmed.length;
    return {
      verified: true,
      quote: {
        text: originalRequest.slice(chosenStart, chosenEnd),
        start: chosenStart,
        end: chosenEnd,
      },
      reason: 'Exact substring verified in original request.',
    };
  }

  // 2. Harmless whitespace and smart-quote normalization mapped back to original offsets
  const { normalized, toOriginalIndex } = buildNormalizedIndexMap(originalRequest);
  const normCandidate = normalizeCandidate(trimmed);
  if (!normCandidate) {
    return {
      verified: false,
      quote: null,
      reason: 'Proposed quote contains no verifiable tokens.',
    };
  }

  let normMatches = findAllOccurrences(normalized, normCandidate);
  if (normMatches.length === 0) {
    normMatches = findAllOccurrences(normalized.toLowerCase(), normCandidate.toLowerCase());
  }

  if (normMatches.length > 0) {
    const candidates: Array<{ start: number; end: number }> = [];
    for (const normStart of normMatches) {
      const normEndLast = normStart + normCandidate.length - 1;
      const origStart = toOriginalIndex[normStart];
      const origLastChar = toOriginalIndex[normEndLast];
      if (origStart !== undefined && origLastChar !== undefined) {
        candidates.push({ start: origStart, end: origLastChar + 1 });
      }
    }

    if (candidates.length > 0) {
      const picked =
        candidates.find(
          (c) => !usedRanges.some((u) => c.start < u.end && c.end > u.start)
        ) ?? candidates[0];

      return {
        verified: true,
        quote: {
          text: originalRequest.slice(picked.start, picked.end),
          start: picked.start,
          end: picked.end,
        },
        reason: 'Verified under whitespace/quote-mark normalization with original offsets.',
      };
    }
  }

  return {
    verified: false,
    quote: null,
    reason: 'Quote could not be verified as a substring of the original request.',
  };
}

function pickPreferredOffset(
  offsets: number[],
  length: number,
  usedRanges: Array<{ start: number; end: number }>
): number {
  for (const start of offsets) {
    const end = start + length;
    const overlaps = usedRanges.some((u) => start < u.end && end > u.start);
    if (!overlaps) return start;
  }
  return offsets[0];
}

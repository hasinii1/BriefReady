import type {
  AgreementInfo,
  DimensionName,
  RawAIExtractionItem,
} from '@/lib/validation/schemas';

export interface ConsolidatedExtractionItem {
  item: RawAIExtractionItem;
  agreedRuns: number;
  totalRuns: number;
  disagreementReason?: string;
}

function normalizeForComparison(text: string | null | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function itemKey(item: RawAIExtractionItem): string {
  const quoteKey = normalizeForComparison(item.quoteText);
  const valueKey = normalizeForComparison(item.value);
  return `${item.dimension}::${valueKey || normalizeForComparison(item.label)}::${quoteKey}`;
}

/**
 * Compares findings across N extraction runs (typically 3).
 * Rule: An item may remain `confirmed` only when all runs agree on value, evidence, and status.
 * If runs disagree, demote conservatively to `unclear`.
 */
export function evaluateRunConsistency(
  runs: RawAIExtractionItem[][]
): {
  items: ConsolidatedExtractionItem[];
  overallAgreement: AgreementInfo | null;
} {
  const totalRuns = runs.length;
  if (totalRuns === 0) {
    return { items: [], overallAgreement: null };
  }

  if (totalRuns === 1) {
    return {
      items: runs[0].map((item) => ({
        item,
        agreedRuns: 1,
        totalRuns: 1,
      })),
      overallAgreement: {
        agreedRuns: 1,
        totalRuns: 1,
        label: '1/1 run (single-run configuration)',
      },
    };
  }

  // Group items across runs by key (or fallback dimension + overlapping quote)
  const groups = new Map<
    string,
    Array<{ runIdx: number; item: RawAIExtractionItem }>
  >();

  runs.forEach((runItems, runIdx) => {
    for (const item of runItems) {
      let matchedKey = itemKey(item);

      // Try fuzzy quote containment matching within same dimension if exact key wasn't seen yet
      if (!groups.has(matchedKey)) {
        const normQuote = normalizeForComparison(item.quoteText);
        for (const [existingKey, existingEntries] of groups.entries()) {
          if (!existingKey.startsWith(`${item.dimension}::`)) continue;
          const existingQuote = normalizeForComparison(existingEntries[0].item.quoteText);
          if (
            normQuote &&
            existingQuote &&
            (normQuote.includes(existingQuote) || existingQuote.includes(normQuote))
          ) {
            matchedKey = existingKey;
            break;
          }
        }
      }

      const list = groups.get(matchedKey) ?? [];
      list.push({ runIdx, item });
      groups.set(matchedKey, list);
    }
  });

  const consolidated: ConsolidatedExtractionItem[] = [];
  let fullAgreementCount = 0;

  for (const entries of groups.values()) {
    // Count distinct runs represented
    const distinctRunIndices = new Set(entries.map((e) => e.runIdx));
    const runsPresent = distinctRunIndices.size;

    const first = entries[0].item;
    const baseValue = normalizeForComparison(first.value);
    const baseQuote = normalizeForComparison(first.quoteText);
    const baseStatus = first.proposedStatus;
    const baseDecision = first.decisionType;

    // Check how many runs agree on status + value + quote + decisionType
    let agreedCount = 0;
    for (const runIdx of distinctRunIndices) {
      const matchInRun = entries.find(
        (e) =>
          e.runIdx === runIdx &&
          e.item.proposedStatus === baseStatus &&
          e.item.decisionType === baseDecision &&
          normalizeForComparison(e.item.value) === baseValue &&
          (normalizeForComparison(e.item.quoteText) === baseQuote ||
            normalizeForComparison(e.item.quoteText).includes(baseQuote) ||
            baseQuote.includes(normalizeForComparison(e.item.quoteText)))
      );
      if (matchInRun) agreedCount++;
    }

    const unanimous = agreedCount === totalRuns && runsPresent === totalRuns;
    if (unanimous) fullAgreementCount++;

    if (!unanimous && first.proposedStatus === 'confirmed') {
      consolidated.push({
        item: {
          ...first,
          proposedStatus: 'unclear',
          value: null,
          reason: `${first.reason} (Demoted: only ${agreedCount}/${totalRuns} extraction runs agreed consistently on value and evidence.)`,
          suggestedClarification:
            first.suggestedClarification ??
            `Please clarify the exact ${first.dimension.toLowerCase()} requirement referenced by "${first.quoteText}".`,
        },
        agreedRuns: agreedCount,
        totalRuns,
        disagreementReason: `Model runs disagreed (${agreedCount}/${totalRuns} agreed on confirmed value and evidence).`,
      });
    } else {
      consolidated.push({
        item: first,
        agreedRuns: agreedCount,
        totalRuns,
      });
    }
  }

  const overallAgreement: AgreementInfo = {
    agreedRuns: fullAgreementCount,
    totalRuns,
    label:
      totalRuns === 3
        ? `${fullAgreementCount} of ${consolidated.length} findings had 3/3 run agreement`
        : `${fullAgreementCount} of ${consolidated.length} findings agreed across ${totalRuns} runs`,
  };

  return { items: consolidated, overallAgreement };
}

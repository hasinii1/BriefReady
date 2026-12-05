import type {
  DimensionName,
  RawAIExtractionItem,
  RawAIExtractionResponse,
} from '@/lib/validation/schemas';
import { detectVagueLanguage } from '@/lib/analysis/vague-language';

interface PatternRule {
  dimension: DimensionName;
  pattern: RegExp;
  label: string;
  extractValue: (matchText: string, fullText: string) => {
    proposedStatus: 'confirmed' | 'unclear';
    decisionType: 'required' | 'explicitly_excluded' | 'existing_responsibility' | 'unresolved';
    value: string | null;
    reason: string;
    clarification?: string;
  };
}

const FALLBACK_RULES: PatternRule[] = [
  // Explicit Exclusions first
  {
    dimension: 'Features and functionality',
    pattern: /(?:we\s+)?(?:do\s+not|don't)\s+(?:need|want|require|include|add)\s+(?:online\s+)?payments?(?:\s+integration)?|no\s+payment\s+integration/gi,
    label: 'Online payment integration',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'explicitly_excluded',
      value: 'Online payment integration excluded',
      reason: `Client explicitly excluded this feature ("${m}").`,
    }),
  },
  {
    dimension: 'Deliverables',
    pattern: /(?:we\s+)?(?:do\s+not|don't)\s+need\s+a\s+mobile\s+app(?:lication)?/gi,
    label: 'Mobile application',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'explicitly_excluded',
      value: 'Mobile application excluded',
      reason: `Client explicitly stated a mobile app is not needed ("${m}").`,
    }),
  },
  {
    dimension: 'Deliverables',
    pattern: /not\s+(?:a\s+shop|an?\s+online\s+store|e-?commerce)/gi,
    label: 'E-commerce / online store',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'explicitly_excluded',
      value: 'Online store / e-commerce excluded',
      reason: `Client explicitly ruled out an online store ("${m}").`,
    }),
  },
  {
    dimension: 'Hosting, deployment and maintenance',
    pattern: /hosting\s+is\s+(?:already\s+)?handled\s+by\s+us|we\s+(?:already\s+)?have\s+(?:our\s+own\s+)?hosting/gi,
    label: 'Hosting ownership',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'existing_responsibility',
      value: 'Client handles hosting',
      reason: `Client stated hosting is an existing client responsibility ("${m}").`,
    }),
  },
  {
    dimension: 'Content and content provider',
    pattern: /we\s+(?:will|can|'ll)\s+(?:provide|supply|prepare|send)\s+(?:all\s+)?(?:the\s+)?(?:[\w\s,]{0,30}?)(?:text|copy|photos|photography|images|content|menu|descriptions|assets|materials)/gi,
    label: 'Client-provided content',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'existing_responsibility',
      value: 'Client will provide content/assets',
      reason: `Client confirmed responsibility for supplying content ("${m}").`,
    }),
  },
  // Deliverables
  {
    dimension: 'Deliverables',
    pattern: /\b(?:website|web\s*app(?:lication)?|mobile\s*app(?:lication)?|e-?commerce\s+(?:platform|store|site)|online\s+store|logo\s+and\s+branding(?:\s+package)?|brand\s+identity|landing\s+page|dashboard|booking\s+system)\b/gi,
    label: 'Primary deliverable',
    extractValue: (m, fullText) => {
      const idx = fullText.toLowerCase().indexOf(m.toLowerCase());
      const prefix = fullText.slice(Math.max(0, idx - 36), idx);
      const suffix = fullText.slice(idx + m.length, Math.min(fullText.length, idx + m.length + 18));
      if (
        /\b(if\s+possible|maybe|would\s+be\s+nice|nice\s+to\s+have)\b/i.test(prefix) ||
        /^\s*(?:,?\s*if\s+possible)\b/i.test(suffix)
      ) {
        return {
          proposedStatus: 'unclear',
          decisionType: 'unresolved',
          value: null,
          reason: `Deliverable/feature "${m.trim()}" is conditional/optional.`,
          clarification: `Is "${m.trim()}" required for v1 or optional for a later phase?`,
        };
      }
      const normalized = m.trim().replace(/\s+/g, ' ');
      const capitalized = normalized.charAt(0).toUpperCase() + normalized.slice(1);
      return {
        proposedStatus: 'confirmed',
        decisionType: 'required',
        value: capitalized,
        reason: `Explicitly requested deliverable ("${m}").`,
      };
    },
  },
  {
    dimension: 'Target audience and project goal',
    pattern: /\b(?:my|our|a|an|the)\s+(?:[\w-]+\s+){0,2}(?:studio|agency|consultancy|consulting\s+firm|bakery|restaurant|business|company|brand|shop)\b/gi,
    label: 'Client/business context',
    extractValue: (m) => {
      const context = m.replace(/^(?:my|our|a|an|the)\s+/i, '');
      return {
        proposedStatus: 'confirmed',
        decisionType: 'required',
        value: context.charAt(0).toUpperCase() + context.slice(1),
        reason: 'The client identified their business context; this does not establish a target audience.',
      };
    },
  },
  // Atomic e-commerce and account requirements
  {
    dimension: 'Target audience and project goal',
    pattern: /\bsell\s+(?:handmade\s+)?[\w-]+(?:\s+[\w-]+){0,3}(?:\s+and\s+[\w-]+(?:\s+[\w-]+){0,3})?/gi,
    label: 'Project goal',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'required',
      value: `Sell ${m.replace(/^sell\s+/i, '')}`,
      reason: 'The client explicitly stated the business goal.',
    }),
  },
  {
    dimension: 'Features and functionality',
    pattern: /\b(?:customer\s+)?user\s+accounts?\b/gi,
    label: 'Customer user accounts',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'required',
      value: 'Customer user accounts',
      reason: 'Customer accounts are explicitly requested.',
    }),
  },
  {
    dimension: 'Deliverables',
    pattern: /\ba\s+few\s+(?:logo\s+)?concepts?\b/gi,
    label: 'Concept quantity',
    extractValue: (m) => ({
      proposedStatus: 'unclear',
      decisionType: 'unresolved',
      value: null,
      reason: `"${m}" does not specify the exact number of initial design concepts.`,
      clarification: 'How many initial logo concepts would you like to receive?',
    }),
  },
  // Specific Page Count (confirmed unless hedged)
  {
    dimension: 'Pages or components',
    pattern: /\bcheckout\s+page\b/gi,
    label: 'Checkout page',
    extractValue: (m) => ({
      proposedStatus: 'confirmed',
      decisionType: 'required',
      value: 'Checkout page',
      reason: 'The checkout page is explicitly requested.',
    }),
  },
  // Specific Page Count (confirmed unless hedged)
  {
    dimension: 'Pages or components',
    pattern: /\b(?:maybe|about|around|approximately|a\s+few)?\s*(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:pages?|screens?|sections?|views?)\b/gi,
    label: 'Page / screen count',
    extractValue: (m) => {
      const isHedged = /\b(maybe|about|around|approximately|a\s+few)\b/i.test(m);
      return {
        proposedStatus: isHedged ? 'unclear' : 'confirmed',
        decisionType: isHedged ? 'unresolved' : 'required',
        value: isHedged ? null : m.trim(),
        reason: isHedged
          ? `Page count is hedged ("${m}") and not confirmed.`
          : `Specific page/screen count stated ("${m}").`,
        clarification: isHedged
          ? `You mentioned "${m.trim()}"—can you confirm the exact list of pages needed?`
          : undefined,
      };
    },
  },
  // Specific Budget
  {
    dimension: 'Budget',
    pattern: /(?:budget\s+(?:is|of|around|about|approx\.?)?\s*)?(?:\$|USD\s*|EUR\s*|£)\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKmM])?/gi,
    label: 'Project budget',
    extractValue: (m, fullText) => {
      const idx = fullText.indexOf(m);
      const windowBefore = fullText.slice(Math.max(0, idx - 24), idx + m.length);
      const isApprox = /\b(around|about|approx(?:imately)?|roughly|maybe|up\s+to|or\s+so)\b|~/i.test(
        windowBefore
      );
      return {
        proposedStatus: isApprox ? 'unclear' : 'confirmed',
        decisionType: isApprox ? 'unresolved' : 'required',
        value: isApprox ? null : m.trim(),
        reason: isApprox
          ? `Budget figure is approximate ("${windowBefore.trim()}") rather than fixed.`
          : `Explicit budget amount stated ("${m}").`,
        clarification: isApprox
          ? `You mentioned "${windowBefore.trim()}"—what is the firm maximum budget?`
          : undefined,
      };
    },
  },
  // Specific Dates / Deadlines
  {
    dimension: 'Timeline and deadlines',
    pattern: /\b(?:Launch\s+goal\s+is\s+)?(?:\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+\d{4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2})\b/gi,
    label: 'Target deadline',
    extractValue: (m) => {
      const hasYear = /\b20\d{2}\b/.test(m);
      const isLaunchGoal = /\blaunch\s+goal\b/i.test(m);
      return {
        proposedStatus: hasYear ? 'confirmed' : 'unclear',
        decisionType: hasYear ? 'required' : 'unresolved',
        value: hasYear
          ? isLaunchGoal
            ? `Launch goal: ${m.replace(/^Launch\s+goal\s+is\s+/i, '').trim()}`
            : m.trim()
          : null,
        reason: hasYear
          ? isLaunchGoal
            ? `The client stated a launch goal, not a confirmed contractual deadline ("${m}").`
            : `Specific calendar date stated ("${m}").`
          : `Date "${m}" is missing the year and must be confirmed.`,
        clarification: hasYear
          ? undefined
          : `Please confirm the full year and milestone expectations for "${m.trim()}".`,
      };
    },
  },
  // Features (explicit positive features)
  {
    dimension: 'Features and functionality',
    pattern: /\b(?:online\s+ordering|contact\s+form|user\s+login|user\s+accounts?|payment\s+integration|stripe|paypal|admin\s+dashboard|appointment\s+booking|search\s+filter|push\s+notifications?)\b/gi,
    label: 'Requested feature',
    extractValue: (m, fullText) => {
      const idx = fullText.toLowerCase().indexOf(m.toLowerCase());
      const prefix = fullText.slice(Math.max(0, idx - 32), idx);
      if (/\b(no|not|don't\s+need|do\s+not\s+need|without|exclude)\b/i.test(prefix)) {
        return {
          proposedStatus: 'confirmed',
          decisionType: 'explicitly_excluded',
          value: `${m.trim()} excluded`,
          reason: `Client excluded "${m.trim()}" in "${prefix.trim()} ${m}".`,
        };
      }
      if (/\b(if\s+possible|maybe|would\s+be\s+nice|nice\s+to\s+have)\b/i.test(prefix)) {
        return {
          proposedStatus: 'unclear',
          decisionType: 'unresolved',
          value: null,
          reason: `Feature "${m.trim()}" is conditional/optional ("${prefix.trim()} ${m}").`,
          clarification: `Is "${m.trim()}" required for v1 launch or optional for a later phase?`,
        };
      }
      return {
        proposedStatus: 'confirmed',
        decisionType: 'required',
        value: m.trim(),
        reason: `Explicitly requested feature ("${m}").`,
      };
    },
  },
  // Technical constraints
  {
    dimension: 'Technical constraints',
    pattern: /\b(?:react|next\.?js|wordpress|shopify|woocommerce|flutter|react\s+native|ios\s+and\s+android|ios|android|postgresql|stripe\s+api)\b/gi,
    label: 'Technical stack / platform',
    extractValue: (m, fullText) => {
      const idx = fullText.toLowerCase().indexOf(m.toLowerCase());
      const prefix = fullText.slice(Math.max(0, idx - 25), idx);
      if (/\b(no|not|don't|do\s+not)\b/i.test(prefix)) {
        return {
          proposedStatus: 'confirmed',
          decisionType: 'explicitly_excluded',
          value: `${m.trim()} excluded`,
          reason: `Client excluded "${m.trim()}".`,
        };
      }
      return {
        proposedStatus: 'confirmed',
        decisionType: 'required',
        value: m.trim(),
        reason: `Explicitly requested platform or technology ("${m}").`,
      };
    },
  },
];

/**
 * Deterministic rule-based fallback extraction.
 * Produces structured raw candidates that STILL pass through the full verification engine,
 * 12-dimension gap checker, and conflict detector. Never pretends to be full AI verification.
 */
export function runDeterministicFallbackExtraction(
  requestText: string,
  isLikelyNonEnglish: boolean
): RawAIExtractionResponse {
  const items: RawAIExtractionItem[] = [];
  const seenSpans = new Set<string>();

  for (const rule of FALLBACK_RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(requestText)) !== null) {
      if (
        rule.dimension === 'Technical constraints' &&
        /\bsimilar\s+to\s*$/i.test(requestText.slice(Math.max(0, m.index - 24), m.index))
      ) {
        continue;
      }

      const quoteText = requestText.slice(m.index, m.index + m[0].length);
      const spanKey = `${rule.dimension}::${m.index}::${m[0].toLowerCase()}`;
      if (seenSpans.has(spanKey)) continue;
      seenSpans.add(spanKey);

      const extracted = rule.extractValue(quoteText, requestText);
      items.push({
        dimension: rule.dimension,
        proposedStatus: extracted.proposedStatus,
        decisionType: extracted.decisionType,
        label: rule.label,
        value: extracted.value,
        quoteText,
        reason: extracted.reason,
        suggestedClarification: extracted.clarification,
      });
    }
  }

  // Add vague-language matches as Unclear items if not already covered at that offset
  const vagueMatches = detectVagueLanguage(requestText);
  for (const v of vagueMatches) {
    const alreadyCovered = items.some(
      (i) =>
        i.dimension === v.dimension &&
        i.quoteText.toLowerCase().includes(v.phrase.toLowerCase())
    );
    if (alreadyCovered) continue;

    items.push({
      dimension: v.dimension,
      proposedStatus: 'unclear',
      decisionType: 'unresolved',
      label: `Ambiguous ${v.dimension.toLowerCase()}`,
      value: null,
      quoteText: v.phrase,
      reason: v.whyAmbiguous,
      suggestedClarification: v.targetedQuestion,
    });
  }

  return {
    items,
    detectedLanguage: isLikelyNonEnglish ? 'non-English' : 'English',
    projectTitleCandidate: null,
    conflictHints: [],
  };
}

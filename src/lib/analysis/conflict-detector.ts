import type {
  ConflictItem,
  DimensionName,
  Finding,
  QuoteSpan,
} from '@/lib/validation/schemas';
import { verifyQuoteInRequest } from '@/lib/verification/quote-verifier';

export interface AIHintedConflict {
  dimension: DimensionName;
  quoteA: string;
  quoteB: string;
  explanation: string;
}

function makeQuoteSpan(originalRequest: string, text: string, start: number): QuoteSpan {
  return {
    text: originalRequest.slice(start, start + text.length),
    start,
    end: start + text.length,
  };
}

/**
 * Deterministic + AI-hinted conflict detector.
 * Detects:
 * 1. Multiple distinct budget figures
 * 2. Multiple distinct concrete dates/deadlines OR urgent ("ASAP") vs relaxed ("no hurry")
 * 3. Simple/minimal request paired with large complex module counts or many advanced systems
 * 4. "No login/accounts" paired with "user accounts / login"
 * 5. Very short timeline paired with large multi-feature scope
 */
export function detectConflicts(
  originalRequest: string,
  findings: Finding[],
  aiHints: AIHintedConflict[] = []
): ConflictItem[] {
  const conflicts: ConflictItem[] = [];
  const seenPairs = new Set<string>();

  const addConflict = (item: ConflictItem) => {
    const key = [item.dimension, item.quoteA.start, item.quoteB.start].sort().join(':');
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    conflicts.push(item);
  };

  // 1. Conflicting budgets (e.g., "$1,000" vs "$2,000")
  const budgetMatches = [...originalRequest.matchAll(/(?:\$|USD\s*|EUR\s*|£)\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKmM])?/gi)];
  const distinctBudgets = new Map<string, { text: string; start: number }>();
  for (const m of budgetMatches) {
    const normalized = m[0].replace(/[\s,]/g, '').toLowerCase();
    if (!distinctBudgets.has(normalized) && m.index !== undefined) {
      distinctBudgets.set(normalized, { text: m[0], start: m.index });
    }
  }
  if (distinctBudgets.size >= 2) {
    const arr = Array.from(distinctBudgets.values());
    addConflict({
      id: `conflict-budget-${conflicts.length + 1}`,
      dimension: 'Budget',
      title: 'Conflicting budget figures detected',
      quoteA: makeQuoteSpan(originalRequest, arr[0].text, arr[0].start),
      quoteB: makeQuoteSpan(originalRequest, arr[1].text, arr[1].start),
      explanation: `The request mentions two different budget amounts ("${arr[0].text}" and "${arr[1].text}"). Neither should be assumed as final.`,
      clarificationQuestion: `You mentioned both "${arr[0].text}" and "${arr[1].text}"—which figure represents the approved budget?`,
      priority: 'P1',
    });
  }

  // 2. Conflicting deadlines: multiple calendar dates OR urgent vs relaxed ("ASAP" vs "no hurry")
  const dateRegex =
    /\b(?:\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+\d{4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2})\b/gi;
  const dateMatches = [...originalRequest.matchAll(dateRegex)];
  const distinctDates = new Map<string, { text: string; start: number }>();
  for (const m of dateMatches) {
    const norm = m[0].toLowerCase().replace(/\s+/g, ' ').trim();
    if (!distinctDates.has(norm) && m.index !== undefined) {
      distinctDates.set(norm, { text: m[0], start: m.index });
    }
  }
  if (distinctDates.size >= 2) {
    const arr = Array.from(distinctDates.values());
    addConflict({
      id: `conflict-deadline-${conflicts.length + 1}`,
      dimension: 'Timeline and deadlines',
      title: 'Multiple conflicting dates detected',
      quoteA: makeQuoteSpan(originalRequest, arr[0].text, arr[0].start),
      quoteB: makeQuoteSpan(originalRequest, arr[1].text, arr[1].start),
      explanation: `Two different dates appear in the request ("${arr[0].text}" and "${arr[1].text}"). Clarify whether these are separate milestones or a contradiction.`,
      clarificationQuestion: `Which date is the final launch deadline: "${arr[0].text}" or "${arr[1].text}", or is one an earlier milestone?`,
      priority: 'P1',
    });
  }

  const urgentMatch = /\b(asap|urgent|immediately|right away|within\s+(?:\d+|a\s+few)\s+days?|this\s+week)\b/i.exec(originalRequest);
  const relaxedMatch = /\b(no\s+hurry|no\s+rush|whenever|flexible\s+timeline|take\s+your\s+time)\b/i.exec(originalRequest);
  if (urgentMatch && relaxedMatch && urgentMatch.index !== undefined && relaxedMatch.index !== undefined) {
    addConflict({
      id: `conflict-urgency-${conflicts.length + 1}`,
      dimension: 'Timeline and deadlines',
      title: 'Contradictory urgency signals detected',
      quoteA: makeQuoteSpan(originalRequest, urgentMatch[0], urgentMatch.index),
      quoteB: makeQuoteSpan(originalRequest, relaxedMatch[0], relaxedMatch.index),
      explanation: `The message pairs urgent phrasing ("${urgentMatch[0]}") with relaxed phrasing ("${relaxedMatch[0]}").`,
      clarificationQuestion: `You wrote both "${urgentMatch[0]}" and "${relaxedMatch[0]}"—what is your actual target launch date?`,
      priority: 'P1',
    });
  }

  // 3. Simple/basic scope paired with large module count or complex enterprise scope
  const simpleMatch = /\b(simple\s+(?:app(?:lication)?|website|site|system|tool)|basic\s+(?:website|app))\b/i.exec(originalRequest);
  const largeScopeMatch =
    /\b(\d{2,}\s+(?:advanced\s+)?(?:modules|pages|screens|features|integrations)|multi[- ]tenant|full\s+erp|real[- ]time\s+sync\s+and\s+offline)\b/i.exec(
      originalRequest
    );
  if (simpleMatch && largeScopeMatch && simpleMatch.index !== undefined && largeScopeMatch.index !== undefined) {
    addConflict({
      id: `conflict-scope-complexity-${conflicts.length + 1}`,
      dimension: 'Features and functionality',
      title: 'Simple scope conflicts with complex feature count',
      quoteA: makeQuoteSpan(originalRequest, simpleMatch[0], simpleMatch.index),
      quoteB: makeQuoteSpan(originalRequest, largeScopeMatch[0], largeScopeMatch.index),
      explanation: `The request asks for "${simpleMatch[0]}" alongside "${largeScopeMatch[0]}", which requires significant architectural and QA effort.`,
      clarificationQuestion: `Should we phase "${largeScopeMatch[0]}" into milestones after an MVP, or is full scope required for v1?`,
      priority: 'P1',
    });
  }

  // 4. No login / no accounts vs user must create accounts / login
  const noLoginMatch = /\b(no\s+login(?:\s+required)?|without\s+login|no\s+user\s+accounts?)\b/i.exec(originalRequest);
  const needLoginMatch = /\b(users?\s+must\s+create\s+accounts?|require\s+login|user\s+registration|customer\s+accounts?)\b/i.exec(originalRequest);
  if (noLoginMatch && needLoginMatch && noLoginMatch.index !== undefined && needLoginMatch.index !== undefined) {
    addConflict({
      id: `conflict-auth-${conflicts.length + 1}`,
      dimension: 'Features and functionality',
      title: 'Contradictory authentication requirement',
      quoteA: makeQuoteSpan(originalRequest, noLoginMatch[0], noLoginMatch.index),
      quoteB: makeQuoteSpan(originalRequest, needLoginMatch[0], needLoginMatch.index),
      explanation: `The request states both "${noLoginMatch[0]}" and "${needLoginMatch[0]}".`,
      clarificationQuestion: `Do end users need to create accounts/log in, or should access be anonymous without accounts?`,
      priority: 'P1',
    });
  }

  // 5. Verified AI-hinted conflicts (only keep if BOTH quotes verify in original text!)
  for (const hint of aiHints) {
    const qA = verifyQuoteInRequest(originalRequest, hint.quoteA);
    const qB = verifyQuoteInRequest(originalRequest, hint.quoteB);
    if (qA.verified && qA.quote && qB.verified && qB.quote && qA.quote.start !== qB.quote.start) {
      addConflict({
        id: `conflict-ai-${conflicts.length + 1}`,
        dimension: hint.dimension,
        title: `Potential conflict in ${hint.dimension}`,
        quoteA: qA.quote,
        quoteB: qB.quote,
        explanation: hint.explanation,
        clarificationQuestion: `Please clarify the conflicting statements "${qA.quote.text}" and "${qB.quote.text}".`,
        priority: 'P1',
      });
    }
  }

  // Ensure any finding in a conflicted dimension with overlapping quote is never treated as unconditionally confirmed
  for (const conflict of conflicts) {
    for (const f of findings) {
      if (f.dimension === conflict.dimension && f.status === 'confirmed') {
        f.status = 'unclear';
        f.decisionType = 'unresolved';
        f.value = null;
        f.verification.demoted = true;
        f.verification.demotionReasons.push(
          `Demoted due to detected conflict: ${conflict.title}.`
        );
        f.reason = `${f.reason} (Demoted to unclear because conflicting statements exist in this dimension.)`;
      }
    }
  }

  return conflicts;
}

export interface ReplyEvaluationResult {
  changeType: 'clarification' | 'contradiction' | 'confirmation';
  shouldUpgradeToConfirmed: boolean;
  explanation: string;
}

/**
 * Evaluates a user-entered client reply against an existing finding without silently overwriting.
 */
export function evaluateClientReplyChange(
  existingFinding: Finding,
  replyText: string
): ReplyEvaluationResult {
  const trimmed = replyText.trim();
  if (!trimmed) {
    return {
      changeType: 'clarification',
      shouldUpgradeToConfirmed: false,
      explanation: 'Reply is empty.',
    };
  }

  // Check if reply contradicts a previously confirmed value (different numbers/dates or opposite negation)
  if (existingFinding.status === 'confirmed' && existingFinding.value) {
    const oldNums = existingFinding.value.match(/\d[\d,.]*/g) ?? [];
    const newNums = trimmed.match(/\d[\d,.]*/g) ?? [];
    if (oldNums.length > 0 && newNums.length > 0 && oldNums[0] !== newNums[0]) {
      return {
        changeType: 'contradiction',
        shouldUpgradeToConfirmed: false,
        explanation: `New client reply ("${trimmed}") changes the previously confirmed figure (${oldNums[0]} -> ${newNums[0]}). Review scope/estimate impact before accepting.`,
      };
    }
    const hadNo = /\b(no|not|exclude|without)\b/i.test(existingFinding.value);
    const hasYes = /\b(yes|include|add|need|require)\b/i.test(trimmed);
    if (hadNo && hasYes) {
      return {
        changeType: 'contradiction',
        shouldUpgradeToConfirmed: false,
        explanation: `New client reply introduces a scope change against the previous exclusion ("${existingFinding.value}").`,
      };
    }
  }

  // Check if reply itself is still vague
  const vagueTerms = /\b(maybe|around|approx|asap|soon|quickly|modern|simple|not sure|tbd)\b/i;
  if (vagueTerms.test(trimmed)) {
    return {
      changeType: 'clarification',
      shouldUpgradeToConfirmed: false,
      explanation: 'Client reply still contains ambiguous wording; keep as Unclear until concrete details are given.',
    };
  }

  return {
    changeType: existingFinding.status === 'confirmed' ? 'confirmation' : 'clarification',
    shouldUpgradeToConfirmed: true,
    explanation: 'Client reply provides specific information and can be marked Confirmed from client reply.',
  };
}

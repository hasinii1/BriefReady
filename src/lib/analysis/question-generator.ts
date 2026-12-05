import type {
  ClientQuestion,
  ConflictItem,
  DimensionName,
  Finding,
  GapItem,
  Priority,
} from '@/lib/validation/schemas';
import type { VagueTermMatch } from '@/lib/analysis/vague-language';

const PRIORITY_ORDER: Record<Priority, number> = { P1: 1, P2: 2, P3: 3 };

function normalizeQuestionKey(q: string): string {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isAlreadyConfirmedTopic(
  dimension: DimensionName,
  question: string,
  findings: Finding[]
): boolean {
  const confirmedForDim = findings.filter(
    (f) => f.dimension === dimension && f.status === 'confirmed'
  );
  if (confirmedForDim.length === 0) return false;

  // If the entire dimension is explicitly excluded or already handled by client, skip generic missing questions
  const fullyResolved = confirmedForDim.some(
    (f) =>
      f.decisionType === 'explicitly_excluded' ||
      f.decisionType === 'existing_responsibility'
  );
  if (fullyResolved && !question.toLowerCase().includes('conflicting')) {
    return true;
  }

  return false;
}

export function generatePrioritisedQuestions(params: {
  findings: Finding[];
  gaps: GapItem[];
  conflicts: ConflictItem[];
  vagueMatches: VagueTermMatch[];
  conditionalQuestions: Array<{
    dimension: DimensionName;
    priority: Priority;
    question: string;
    context: string;
  }>;
}): ClientQuestion[] {
  const questions: ClientQuestion[] = [];
  const seenKeys = new Set<string>();
  const coveredDimensionsBySpecific = new Set<DimensionName>();
  const seenUnclearEvidence = new Set<string>();
  const coveredVagueMatches = new Set<string>();
  const confirmedDeliverables = params.findings
    .filter((f) => f.dimension === 'Deliverables' && f.status === 'confirmed')
    .map((f) => `${f.value ?? ''} ${f.label}`)
    .join(' ');
  const isBrandingOnlyProject =
    /\b(?:logo|branding|brand identity)\b/i.test(confirmedDeliverables) &&
    !/\b(?:website|web app|mobile app|e-?commerce|online store)\b/i.test(
      confirmedDeliverables
    );

  if (isBrandingOnlyProject) {
    for (const dimension of [
      'Pages or components',
      'Features and functionality',
      'Responsibilities',
      'Technical constraints',
      'Hosting, deployment and maintenance',
    ] as const) {
      coveredDimensionsBySpecific.add(dimension);
    }
  }

  const pushQuestion = (q: Omit<ClientQuestion, 'id'>) => {
    const key = normalizeQuestionKey(q.question);
    if (!key || seenKeys.has(key)) return;
    // Prevent near-duplicate questions within the same dimension when same first 5 words
    const shortSig = `${q.dimension}::${key.split(' ').slice(0, 5).join(' ')}`;
    if (seenKeys.has(shortSig)) return;

    seenKeys.add(key);
    seenKeys.add(shortSig);
    questions.push({
      ...q,
      id: `q-${questions.length + 1}`,
    });
  };

  // 1. Conflict questions first (always P1 blocking)
  for (const conflict of params.conflicts) {
    coveredDimensionsBySpecific.add(conflict.dimension);
    pushQuestion({
      question: conflict.clarificationQuestion,
      dimension: conflict.dimension,
      priority: 'P1',
      reason: conflict.explanation,
      relatedEvidence: `"${conflict.quoteA.text}" vs "${conflict.quoteB.text}"`,
      blocksInitiation: true,
      sourceTag: 'conflict',
    });
  }

  const designFindings = params.findings.filter(
    (f) =>
      f.dimension === 'Design and visual direction' && f.status === 'unclear'
  );
  const designVagueMatches = params.vagueMatches.filter(
    (v) => v.dimension === 'Design and visual direction'
  );
  if (designFindings.length > 0 || designVagueMatches.length > 0) {
    const evidence = Array.from(
      new Set([
        ...designFindings.map((f) => f.quote?.text).filter((text): text is string => Boolean(text)),
        ...designVagueMatches.map((v) => v.phrase),
      ])
    );
    const sourceText = evidence.join(' ');
    const reference = /\bsimilar to\s+([\w][\w-]*)/i.exec(sourceText)?.[1];
    const asksAboutLogo = /\blogo\b/i.test(sourceText);
    const question = reference
      ? `What visual direction do you prefer for the ${asksAboutLogo ? 'logo' : 'project'}? Could you share examples or explain which aspects of ${reference}'s branding you like?`
      : `What visual direction do you prefer for the ${asksAboutLogo ? 'logo' : 'project'}? Could you share examples or describe the style you have in mind?`;

    coveredDimensionsBySpecific.add('Design and visual direction');
    pushQuestion({
      question,
      dimension: 'Design and visual direction',
      priority: 'P2',
      reason: designFindings.map((f) => f.reason).concat(
        designVagueMatches.map((v) => v.whyAmbiguous)
      ).join(' '),
      relatedEvidence: evidence.length > 0 ? evidence.join('; ') : null,
      blocksInitiation: false,
      sourceTag: 'unclear_phrase',
    });
  }

  // 2. Unclear findings from AI/verification
  for (const f of params.findings) {
    if (f.status !== 'unclear') continue;
    if (f.dimension === 'Design and visual direction') continue;
    const evidenceKey = `${f.dimension}::${normalizeQuestionKey(f.quote?.text ?? f.label)}`;
    if (seenUnclearEvidence.has(evidenceKey)) continue;
    seenUnclearEvidence.add(evidenceKey);
    const relatedVagueMatches = params.vagueMatches.filter(
      (v) =>
        v.dimension === f.dimension &&
        f.quote?.text.toLowerCase().includes(v.phrase.toLowerCase())
    );
    relatedVagueMatches.forEach((v) =>
      coveredVagueMatches.add(`${v.dimension}::${v.start}::${v.end}`)
    );
    const questionText =
      relatedVagueMatches[0]?.targetedQuestion ||
      f.suggestedClarification?.trim() ||
      `Could you clarify your exact requirements for ${f.dimension.toLowerCase()} (referenced as "${f.quote?.text ?? f.label}")?`;

    coveredDimensionsBySpecific.add(f.dimension);
    pushQuestion({
      question: questionText,
      dimension: f.dimension,
      priority: f.priority,
      reason: f.reason,
      relatedEvidence: f.quote?.text ?? null,
      blocksInitiation: f.priority === 'P1',
      sourceTag: 'unclear_phrase',
    });
  }

  // 3. Deterministic vague-language questions
  for (const v of params.vagueMatches) {
    if (v.dimension === 'Design and visual direction') continue;
    if (coveredVagueMatches.has(`${v.dimension}::${v.start}::${v.end}`)) continue;
    if (isAlreadyConfirmedTopic(v.dimension, v.targetedQuestion, params.findings)) {
      continue;
    }
    coveredDimensionsBySpecific.add(v.dimension);
    pushQuestion({
      question: v.targetedQuestion,
      dimension: v.dimension,
      priority: v.dimension === 'Timeline and deadlines' || v.dimension === 'Budget' ? 'P1' : 'P2',
      reason: v.whyAmbiguous,
      relatedEvidence: v.phrase,
      blocksInitiation: v.dimension === 'Timeline and deadlines' || v.dimension === 'Budget',
      sourceTag: 'vague_word',
    });
  }

  // 4. Conditional gap questions (e-commerce, auth, mobile)
  for (const c of params.conditionalQuestions) {
    if (isAlreadyConfirmedTopic(c.dimension, c.question, params.findings)) continue;
    coveredDimensionsBySpecific.add(c.dimension);
    pushQuestion({
      question: c.question,
      dimension: c.dimension,
      priority: c.priority,
      reason: `Conditional check (${c.context}).`,
      relatedEvidence: null,
      blocksInitiation: c.priority === 'P1',
      sourceTag: 'conditional',
    });
  }

  // 5. Missing dimension questions (if not already covered by a specific question for that dimension)
  for (const gap of params.gaps) {
    if (gap.status !== 'missing') continue;
    if (coveredDimensionsBySpecific.has(gap.dimension)) continue;

    const questionMap: Record<DimensionName, string> = {
      Deliverables: 'What exact final deliverables do you expect from this project?',
      'Pages or components': 'Which specific pages, screens, or sections need to be built?',
      'Features and functionality': 'What core features or user interactions must be included?',
      'Content and content provider': 'Who will provide the text content, images, and brand assets?',
      Responsibilities: 'Which tasks (such as domain, accounts, or QA) will your team handle versus ours?',
      'Timeline and deadlines': 'What is your target launch date or required timeline?',
      Budget: 'What is your approved budget or target budget range for this project?',
      'Technical constraints': 'Are there any required technologies, CMS platforms, or third-party integrations?',
      'Design and visual direction': 'Do you have brand guidelines or 2–3 reference sites showing the visual style you prefer?',
      'Target audience and project goal': (() => {
        const ecommerce = params.findings.some(
          (f) =>
            f.status === 'confirmed' &&
            /e-?commerce|store|shop/i.test(`${f.value ?? ''} ${f.label}`)
        );
        if (isBrandingOnlyProject) {
          return 'Who is the primary target audience for this branding project?';
        }
        return ecommerce
          ? 'Who is the primary target audience for this e-commerce store?'
          : 'Who is the target audience and what is the primary business goal of this project?';
      })(),
      'Approval process and definition of done': 'Who will give final sign-off, and how many revision rounds should we plan for?',
      'Hosting, deployment and maintenance': 'Where will this be hosted, and who will handle deployment and ongoing maintenance?',
    };

    pushQuestion({
      question: questionMap[gap.dimension],
      dimension: gap.dimension,
      priority: gap.priority,
      reason: gap.whyItMatters,
      relatedEvidence: null,
      blocksInitiation: gap.priority === 'P1',
      sourceTag: 'missing_dimension',
    });
  }

  // Sort by Priority (P1 -> P2 -> P3), then conflicts first
  return questions.sort((a, b) => {
    const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (pDiff !== 0) return pDiff;
    if (a.sourceTag === 'conflict' && b.sourceTag !== 'conflict') return -1;
    if (b.sourceTag === 'conflict' && a.sourceTag !== 'conflict') return 1;
    return 0;
  });
}

export function formatClientMessage(questions: ClientQuestion[]): string {
  if (questions.length === 0) {
    return 'Thank you for the detailed project request. All critical project requirements are confirmed, and we are ready to proceed.';
  }

  const p1 = questions.filter((q) => q.priority === 'P1');
  const p2 = questions.filter((q) => q.priority === 'P2');
  const p3 = questions.filter((q) => q.priority === 'P3');

  const lines: string[] = [
    'Hi,',
    '',
    'Thank you for sharing your project request. To make sure we align on exact scope, timeline, and estimates before starting, could you please confirm the following details?',
    '',
  ];

  if (p1.length > 0) {
    lines.push('Critical decisions needed to start:');
    p1.forEach((q, idx) => lines.push(`${idx + 1}. ${q.question}`));
    lines.push('');
  }

  if (p2.length > 0) {
    lines.push('Scope & planning clarifications:');
    p2.forEach((q, idx) => lines.push(`${idx + 1}. ${q.question}`));
    lines.push('');
  }

  if (p3.length > 0) {
    lines.push('Additional preferences & sign-off:');
    p3.forEach((q, idx) => lines.push(`${idx + 1}. ${q.question}`));
    lines.push('');
  }

  lines.push('Once these are confirmed, we can finalize the project brief and timeline.');
  lines.push('');
  lines.push('Best regards,');

  return lines.join('\n');
}

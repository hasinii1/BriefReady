import { RunnableLambda, RunnableSequence } from '@langchain/core/runnables';
import {
  ReviewResponseSchema,
  type AnalysisMode,
  type Finding,
  type PipelineStage,
  type RawAIExtractionResponse,
  type ReviewResponse,
} from '@/lib/validation/schemas';
import { inspectClientRequestSecurity } from '@/lib/security/sanitize';
import { isGeminiConfigured } from '@/lib/ai/gemini';
import {
  crossCheckFindingsRunnable,
  extractRequirementsRunnable,
  targetedReExtractionRunnable,
  type CrossCheckCandidate,
} from '@/lib/ai/extraction';
import { verifyQuoteInRequest } from '@/lib/verification/quote-verifier';
import {
  detectDecisionTypeFromQuote,
  verifyValueAgainstQuote,
} from '@/lib/verification/value-verifier';
import {
  evaluateRunConsistency,
  type ConsolidatedExtractionItem,
} from '@/lib/verification/consistency';
import { detectVagueLanguage } from '@/lib/analysis/vague-language';
import { evaluateTwelveDimensionGaps } from '@/lib/analysis/gap-checker';
import {
  detectConflicts,
  type AIHintedConflict,
} from '@/lib/analysis/conflict-detector';
import { generatePrioritisedQuestions } from '@/lib/analysis/question-generator';
import { calculateReadiness } from '@/lib/analysis/readiness';
import { runDeterministicFallbackExtraction } from '@/lib/analysis/fallback';
import { generateProjectBrief } from '@/lib/generation/brief-generator';
import { generateDeliverablesChecklist } from '@/lib/generation/checklist-generator';

export interface PipelineInput {
  requestText: string;
  consistencyRuns?: number;
  preferFallback?: boolean;
}

interface Stage1Output {
  originalRequest: string;
  sanitizedForPrompt: string;
  isLikelyNonEnglish: boolean;
  detectedLanguage: string;
  warnings: string[];
  stages: PipelineStage[];
  runsRequested: number;
  preferFallback: boolean;
}

interface Stage2Output extends Stage1Output {
  analysisMode: AnalysisMode;
  runs: RawAIExtractionResponse[];
  runsCompleted: number;
  projectTitleCandidate: string | null;
  aiConflictHints: AIHintedConflict[];
}

function normalizeBusinessContext(
  extraction: RawAIExtractionResponse,
  requestText: string
): RawAIExtractionResponse {
  const items = [...extraction.items];
  const contextPattern =
    /\b(?:my|our|a|an|the)\s+(?:[\w-]+\s+){0,2}(?:studio|agency|consultancy|consulting\s+firm|bakery|restaurant|business|company|brand|shop)\b/gi;

  for (const match of requestText.matchAll(contextPattern)) {
    const quoteText = match[0];
    const context = quoteText.replace(/^(?:my|our|a|an|the)\s+/i, '');
    const value = context.charAt(0).toUpperCase() + context.slice(1);
    const businessContext = items.findIndex(
      (item) =>
        item.dimension === 'Target audience and project goal' &&
        (/\b(?:audience|context)\b/i.test(item.label) ||
          item.value?.toLowerCase().includes(context.toLowerCase())) &&
        (item.quoteText.toLowerCase().includes(quoteText.toLowerCase()) ||
          item.quoteText.toLowerCase().includes(context.toLowerCase()))
    );

    if (businessContext >= 0) {
      items[businessContext] = {
        ...items[businessContext],
        label: 'Client/business context',
        value,
        reason:
          'The client identified their business context; this does not establish a target audience.',
      };
    }
  }

  return { ...extraction, items };
}

function comparisonQuote(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.,!?;:]+$/, '');
}

function isUnanimouslyExtracted(
  candidate: RawAIExtractionResponse['items'][number],
  runs: RawAIExtractionResponse[]
): boolean {
  if (runs.length !== 3) return false;
  const expectedQuote = comparisonQuote(candidate.quoteText);
  return runs.every((run) =>
    run.items.some(
      (item) =>
        item.dimension === candidate.dimension &&
        item.proposedStatus === candidate.proposedStatus &&
        item.decisionType === candidate.decisionType &&
        comparisonQuote(item.quoteText) === expectedQuote &&
        (item.value ?? '').toLowerCase().trim() ===
          (candidate.value ?? '').toLowerCase().trim()
    )
  );
}

function quoteCoversCandidate(
  item: RawAIExtractionResponse['items'][number],
  quoteText: string
): boolean {
  const itemQuote = comparisonQuote(item.quoteText);
  const candidateQuote = comparisonQuote(quoteText);
  return Boolean(itemQuote && candidateQuote && itemQuote === candidateQuote);
}

function preserveLaunchGoalWording(
  extraction: RawAIExtractionResponse,
  requestText: string
): RawAIExtractionResponse {
  const launchGoals = Array.from(
    requestText.matchAll(
      /\blaunch\s+goal\s+is\s+((?:\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+\d{4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}))\b/gi
    )
  );
  if (launchGoals.length === 0) return extraction;

  return {
    ...extraction,
    items: extraction.items.map((item) => {
      if (item.dimension !== 'Timeline and deadlines') return item;
      const match = launchGoals.find((candidate) =>
        item.quoteText
          .toLowerCase()
          .includes((candidate[1] ?? '').toLowerCase())
      );
      if (!match) return item;

      const date = match[1].trim();
      return {
        ...item,
        quoteText: match[0],
        value:
          item.proposedStatus === 'confirmed'
            ? `Launch goal: ${date}`
            : item.value,
        reason: `${item.reason} Preserved as the client's launch goal, not a guaranteed contractual deadline.`,
      };
    }),
  };
}

function normalizeAtomicEvidence(
  extraction: RawAIExtractionResponse,
  requestText: string
): RawAIExtractionResponse {
  const deterministicCandidates = runDeterministicFallbackExtraction(
    requestText,
    false
  ).items;
  const atomicItems: RawAIExtractionResponse['items'] = [];

  for (const item of extraction.items) {
    const normalizedQuote = item.quoteText.toLowerCase();
    const compactQuote = normalizedQuote.replace(/[^a-z0-9]/g, '');
    const valueNumbers = (item.value?.match(/\d[\d,.]*/g) ?? []).map((n) =>
      n.replace(/,/g, '')
    );
    const quoteNumbers = (normalizedQuote.match(/\d[\d,.]*/g) ?? []).map((n) =>
      n.replace(/,/g, '')
    );
    const hasUnsupportedNumber = valueNumbers.some(
      (number) => !quoteNumbers.includes(number)
    );
    const supportedAtomics = deterministicCandidates.filter((candidate) => {
      const candidateQuote = candidate.quoteText.toLowerCase();
      return (
        candidateQuote.replace(/[^a-z0-9]/g, '') !== compactQuote &&
        normalizedQuote.includes(candidateQuote) &&
        (candidate.proposedStatus === 'unclear' ||
          item.proposedStatus === 'confirmed')
      );
    });
    const supportsSameDimensionAtomic = supportedAtomics.some(
      (candidate) => candidate.dimension === item.dimension
    );

    if (supportsSameDimensionAtomic && !hasUnsupportedNumber) {
      atomicItems.push(...supportedAtomics);
    } else {
      atomicItems.push(item);
    }
  }

  const uniqueItems = atomicItems.filter(
    (item, index, list) =>
      list.findIndex(
        (candidate) =>
          candidate.dimension === item.dimension &&
          candidate.proposedStatus === item.proposedStatus &&
          candidate.decisionType === item.decisionType &&
          candidate.value?.toLowerCase() === item.value?.toLowerCase() &&
          candidate.quoteText.toLowerCase() === item.quoteText.toLowerCase()
      ) === index
  );
  const designReferences = Array.from(
    requestText.matchAll(/\bsimilar\s+to\s+([\w-]+)/gi),
    (match) => match[1].toLowerCase()
  );
  const filteredItems = uniqueItems.filter((item) => {
    if (item.dimension !== 'Technical constraints') return true;
    const quotedBrand = item.quoteText.toLowerCase().trim();
    if (!designReferences.includes(quotedBrand)) return true;

    const escapedBrand = quotedBrand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const occurrences = Array.from(
      requestText.matchAll(new RegExp(`\\b${escapedBrand}\\b`, 'gi'))
    );
    return occurrences.some(
      (occurrence) =>
        occurrence.index !== undefined &&
        !/\bsimilar\s+to\s*$/i.test(
          requestText.slice(Math.max(0, occurrence.index - 24), occurrence.index)
        )
    );
  });

  const normalized = normalizeBusinessContext(
    { ...extraction, items: filteredItems },
    requestText
  );
  return preserveLaunchGoalWording(normalized, requestText);
}

function getConfiguredRunCount(requested?: number): number {
  if (requested && requested >= 1 && requested <= 3) return requested;
  const envRuns = Number(process.env.BRIEFREADY_CONSISTENCY_RUNS);
  if (Number.isFinite(envRuns) && envRuns >= 1 && envRuns <= 3) {
    return envRuns;
  }
  return 3;
}

function buildInputGuardStage() {
  return RunnableLambda.from(async (input: PipelineInput): Promise<Stage1Output> => {
    const originalRequest = input.requestText.trim();
    const sec = inspectClientRequestSecurity(originalRequest);
    const warnings: string[] = [];

    if (sec.injectionPatternsDetected.length > 0) {
      warnings.push(
        `Untrusted prompt-injection pattern detected and neutralized as plain client text (${sec.injectionPatternsDetected.join('; ')}).`
      );
    }

    if (sec.isLikelyNonEnglish) {
      warnings.push(
        'Non-English text detected. Original quotes are preserved, but English-focused extraction rules may provide limited coverage.'
      );
    }

    const runsRequested = getConfiguredRunCount(input.consistencyRuns);

    return {
      originalRequest,
      sanitizedForPrompt: sec.sanitizedForPrompt,
      isLikelyNonEnglish: sec.isLikelyNonEnglish,
      detectedLanguage: sec.isLikelyNonEnglish ? 'Non-English / Mixed' : 'English',
      warnings,
      stages: [
        {
          name: 'Input guard & prompt isolation',
          actor: 'Code',
          status: 'completed',
          detail:
            sec.injectionPatternsDetected.length > 0
              ? 'Sanitized untrusted input and flagged prompt-injection patterns.'
              : 'Validated request boundaries and isolated untrusted client text.',
        },
      ],
      runsRequested,
      preferFallback: Boolean(input.preferFallback),
    };
  });
}

function buildExtractionStage() {
  return RunnableLambda.from(async (s1: Stage1Output): Promise<Stage2Output> => {
    const canUseGemini = !s1.preferFallback && isGeminiConfigured();

    if (canUseGemini) {
      const execResult = await extractRequirementsRunnable.invoke({
        sanitizedRequest: s1.sanitizedForPrompt,
        runsRequested: s1.runsRequested,
      });

      if (execResult.runs.length > 0) {
        const primary = execResult.runs[0];
        const allHints: AIHintedConflict[] = [];
        for (const r of execResult.runs) {
          if (r.conflictHints) allHints.push(...r.conflictHints);
        }

        return {
          ...s1,
          detectedLanguage: primary.detectedLanguage || s1.detectedLanguage,
          warnings: [...s1.warnings, ...execResult.warnings],
          analysisMode: 'live_ai',
          runs: execResult.runs.map((run) =>
            normalizeAtomicEvidence(run, s1.originalRequest)
          ),
          runsCompleted: execResult.runsCompleted,
          projectTitleCandidate: primary.projectTitleCandidate ?? null,
          aiConflictHints: allHints,
          stages: [
            ...s1.stages,
            {
              name: 'AI structured extraction (LangChain + Gemini)',
              actor: 'AI',
              status: 'completed',
              detail: `Completed ${execResult.runsCompleted}/${execResult.runsRequested} structured extraction run(s).`,
            },
          ],
        };
      }

      // Live AI failed -> transparent deterministic fallback
      const fallbackWarning =
        execResult.usedFallbackReason ||
        'Live Gemini extraction was unavailable; ran deterministic fallback analyzer.';
      const fallbackRun = runDeterministicFallbackExtraction(
        s1.originalRequest,
        s1.isLikelyNonEnglish
      );

      return {
        ...s1,
        warnings: [
          ...s1.warnings,
          `${fallbackWarning} Deterministic fallback mode is active—this is a rule-based baseline, not full AI verification.`,
        ],
        analysisMode: 'fallback',
        runs: [fallbackRun],
        runsCompleted: 0,
        projectTitleCandidate: null,
        aiConflictHints: [],
        stages: [
          ...s1.stages,
          {
            name: 'AI structured extraction (LangChain + Gemini)',
            actor: 'AI',
            status: 'fallback',
            detail: 'Gemini unavailable; switched to deterministic rule-based extractor.',
          },
        ],
      };
    }

    const fallbackRun = runDeterministicFallbackExtraction(
      s1.originalRequest,
      s1.isLikelyNonEnglish
    );
    const reasonMsg = s1.preferFallback
      ? 'Deterministic fallback mode selected for this review.'
      : 'GEMINI_API_KEY is not configured on the server. Running deterministic fallback analyzer.';

    return {
      ...s1,
      warnings: [
        ...s1.warnings,
        `${reasonMsg} Results reflect rule-based extraction and full deterministic verification, not live Gemini AI.`,
      ],
      analysisMode: 'fallback',
      runs: [fallbackRun],
      runsCompleted: 0,
      projectTitleCandidate: null,
      aiConflictHints: [],
      stages: [
        ...s1.stages,
        {
          name: 'AI structured extraction',
          actor: 'Code',
          status: 'fallback',
          detail: reasonMsg,
        },
      ],
    };
  });
}

function buildVerificationAndAnalysisStage() {
  return RunnableLambda.from(async (s2: Stage2Output): Promise<ReviewResponse> => {
    const stages = [...s2.stages];
    const warnings = [...s2.warnings];

    // Step 3 & 4: Consistency voting across runs
    const initialConsistency =
      s2.analysisMode === 'live_ai'
        ? evaluateRunConsistency(s2.runs.map((r) => r.items))
        : null;
    let consolidated =
      initialConsistency?.items ??
      (s2.runs[0]?.items ?? []).map(
        (item): ConsolidatedExtractionItem => ({
          item,
          agreedRuns: 0,
          totalRuns: 1,
          disagreementReason: undefined,
        })
      );
    const overallAgreement = initialConsistency?.overallAgreement ?? null;

    if (s2.analysisMode === 'live_ai') {
      stages.push({
        name: 'Multi-run consistency voting',
        actor: 'Code',
        status: 'completed',
        detail: overallAgreement?.label ?? 'Evaluated run agreement.',
      });
    }

    let targetedReExtractionRuns = 0;
    if (s2.analysisMode === 'live_ai') {
      const deterministicCandidates = runDeterministicFallbackExtraction(
        s2.originalRequest,
        s2.isLikelyNonEnglish
      ).items.filter(
        (item) =>
          item.proposedStatus === 'confirmed' &&
          !isUnanimouslyExtracted(item, s2.runs)
      );

      if (deterministicCandidates.length > 0) {
        const targeted = await targetedReExtractionRunnable.invoke({
          requestText: s2.originalRequest,
          candidates: deterministicCandidates.map(({ dimension, quoteText }) => ({
            dimension,
            quoteText,
          })),
        });
        targetedReExtractionRuns = targeted.runs.length;
        warnings.push(...targeted.warnings);

        const normalizedTargetRuns = targeted.runs.map((run) =>
          normalizeAtomicEvidence(run, s2.originalRequest)
        );
        const targetAgreement = evaluateRunConsistency(
          normalizedTargetRuns.map((run) => run.items)
        );
        let acceptedTargets = 0;

        if (targeted.runs.length === 3) {
          for (const candidate of deterministicCandidates) {
            const agreed = targetAgreement.items.find(
              (entry) =>
                entry.agreedRuns === 3 &&
                entry.totalRuns === 3 &&
                entry.item.dimension === candidate.dimension &&
                entry.item.proposedStatus === 'confirmed' &&
                entry.item.decisionType === candidate.decisionType &&
                quoteCoversCandidate(entry.item, candidate.quoteText)
            );
            if (!agreed) continue;

            consolidated = consolidated.filter(
              (entry) =>
                entry.item.dimension !== candidate.dimension ||
                !quoteCoversCandidate(entry.item, candidate.quoteText)
            );
            consolidated.push(agreed);
            acceptedTargets++;
          }
        }

        stages.push({
          name: 'Targeted requirement re-extraction',
          actor: 'AI + Code',
          status: 'completed',
          detail:
            targeted.runs.length === 3
              ? `Ran 3 targeted extraction passes for ${deterministicCandidates.length} uncertain or absent atomic requirement(s); ${acceptedTargets} gained unanimous targeted agreement.`
              : `Completed ${targeted.runs.length}/3 targeted passes; no candidate was upgraded without full three-run agreement.`,
        });
      }
    }

    // Step 5 & 6: Deterministic Quote Verification + Value Verification
    const usedRanges: Array<{ start: number; end: number }> = [];
    const verifiedFindings: Finding[] = [];
    let verifiedQuoteCount = 0;
    let rejectedQuoteCount = 0;
    let totalQuoteCount = 0;
    let demotedCount = 0;
    let unsupportedConcreteValuesRejected = 0;

    // Deduplicate identical (dimension + normalized quote) entries
    const seenFindingKeys = new Set<string>();

    consolidated.forEach((entry, idx) => {
      const raw = entry.item;
      const hasProposedQuote = Boolean(raw.quoteText && raw.quoteText.trim().length > 0);
      if (hasProposedQuote) totalQuoteCount++;

      const quoteRes = verifyQuoteInRequest(
        s2.originalRequest,
        raw.quoteText ?? '',
        usedRanges
      );

      if (quoteRes.verified && quoteRes.quote) {
        verifiedQuoteCount++;
        usedRanges.push({ start: quoteRes.quote.start, end: quoteRes.quote.end });
      } else if (hasProposedQuote) {
        rejectedQuoteCount++;
      }

      const exclusionDecisionType =
        quoteRes.verified && quoteRes.quote
          ? detectDecisionTypeFromQuote(
              quoteRes.quote.text,
              raw.decisionType
            )
          : raw.decisionType;
      const exclusionLabel = raw.label.replace(/\s+integration$/i, '').trim();
      const supportedExclusionValue =
        raw.proposedStatus === 'confirmed' &&
        exclusionDecisionType === 'explicitly_excluded' &&
        quoteRes.verified &&
        quoteRes.quote &&
        raw.value
          ? quoteRes.quote.text
              .toLowerCase()
              .includes(exclusionLabel.toLowerCase())
            ? `${exclusionLabel} excluded`
            : raw.value
          : null;
      const proposedValue =
        exclusionDecisionType === 'explicitly_excluded'
          ? supportedExclusionValue
          : raw.value;

      const valRes = verifyValueAgainstQuote({
        proposedStatus: raw.proposedStatus,
        proposedDecisionType: raw.decisionType,
        proposedValue,
        quoteText: quoteRes.quote?.text ?? null,
        quoteVerified: quoteRes.verified,
      });

      unsupportedConcreteValuesRejected += valRes.unsupportedConcreteValues.length;

      const demotionReasons: string[] = [];
      if (entry.disagreementReason) demotionReasons.push(entry.disagreementReason);
      if (!quoteRes.verified && raw.proposedStatus === 'confirmed') {
        demotionReasons.push(quoteRes.reason);
      }
      demotionReasons.push(...valRes.reasons);

      const wasDemoted =
        raw.proposedStatus === 'confirmed' && valRes.finalStatus !== 'confirmed';
      if (wasDemoted || Boolean(entry.disagreementReason)) {
        demotedCount++;
      }

      const dedupKey = `${raw.dimension}::${(quoteRes.quote?.text ?? raw.label).toLowerCase().trim()}`;
      if (seenFindingKeys.has(dedupKey)) return;
      seenFindingKeys.add(dedupKey);

      const priority =
        raw.dimension === 'Deliverables' ||
        raw.dimension === 'Pages or components' ||
        raw.dimension === 'Features and functionality' ||
        raw.dimension === 'Timeline and deadlines' ||
        raw.dimension === 'Budget'
          ? 'P1'
          : raw.dimension === 'Approval process and definition of done'
            ? 'P3'
            : 'P2';

      verifiedFindings.push({
        id: `finding-${idx + 1}`,
        dimension: raw.dimension,
        status: valRes.finalStatus,
        decisionType: valRes.finalDecisionType,
        label: raw.label,
        value: valRes.finalStatus === 'confirmed' ? proposedValue : null,
        quote: quoteRes.quote,
        reason:
          demotionReasons.length > 0
            ? `${raw.reason} [Verification: ${demotionReasons.join(' ')}]`
            : raw.reason,
        priority,
        agreement:
          s2.analysisMode === 'live_ai'
            ? {
                agreedRuns: entry.agreedRuns,
                totalRuns: entry.totalRuns,
                label: `${entry.agreedRuns}/${entry.totalRuns} runs agree`,
              }
            : null,
        source: 'request',
        suggestedClarification: raw.suggestedClarification,
        verification: {
          quoteVerified: quoteRes.verified,
          valueVerified: valRes.passed,
          crossCheckPassed: null,
          demoted: wasDemoted || Boolean(entry.disagreementReason),
          originalProposedStatus: raw.proposedStatus,
          proposedInterpretation: proposedValue ?? raw.label,
          demotionReasons,
        },
        clientReplyNote: null,
      });
    });

    stages.push({
      name: 'Deterministic quote & value verification',
      actor: 'Code',
      status: 'completed',
      detail: `Verified ${verifiedQuoteCount}/${totalQuoteCount} quotes; rejected ${unsupportedConcreteValuesRejected} unsupported concrete value(s).`,
    });

    // Step 7: Independent AI Cross-Check on remaining confirmed findings (live AI mode only)
    let crossCheckPerformed = false;
    let crossCheckRejectedCount = 0;

    if (s2.analysisMode === 'live_ai') {
      const confirmedCandidates: CrossCheckCandidate[] = verifiedFindings
        .map((f, index) => ({ f, index }))
        .filter(({ f }) => f.status === 'confirmed' && f.value && f.quote)
        .map(({ f, index }) => ({
          index,
          dimension: f.dimension,
          proposedValue: f.value!,
          quoteText: f.quote!.text,
        }));

      if (confirmedCandidates.length > 0) {
        const ccResults = await crossCheckFindingsRunnable.invoke(confirmedCandidates);
        if (ccResults) {
          crossCheckPerformed = true;
          for (const cand of confirmedCandidates) {
            const res = ccResults.get(cand.index);
            const target = verifiedFindings[cand.index];
            if (!res || !target) continue;

            target.verification.crossCheckPassed = res.supported;
            if (!res.supported) {
              crossCheckRejectedCount++;
              target.status = 'unclear';
              target.decisionType = 'unresolved';
              target.value = null;
              if (!target.verification.demoted) {
                target.verification.demoted = true;
                demotedCount++;
              }
              target.verification.demotionReasons.push(
                `Cross-check rejected confirmation: ${res.reason}`
              );
              target.reason = `${target.reason} [Cross-check: ${res.reason}]`;
            }
          }
        }
      }

      stages.push({
        name: 'Independent cross-check audit',
        actor: 'AI + Code',
        status: crossCheckPerformed ? 'completed' : 'skipped',
        detail: crossCheckPerformed
          ? `Audited ${confirmedCandidates.length} confirmed item(s); demoted ${crossCheckRejectedCount}.`
          : 'Cross-check skipped or no confirmed candidates remained.',
      });
    }

    // Ensure vague-language matches are surfaced as Unclear findings if not already captured
    const vagueMatches = detectVagueLanguage(s2.originalRequest);
    for (const v of vagueMatches) {
      const exists = verifiedFindings.some(
        (f) =>
          f.dimension === v.dimension &&
          f.quote &&
          (f.quote.text.toLowerCase().includes(v.phrase.toLowerCase()) ||
            v.phrase.toLowerCase().includes(f.quote.text.toLowerCase()))
      );
      if (!exists) {
        verifiedFindings.push({
          id: `vague-${verifiedFindings.length + 1}`,
          dimension: v.dimension,
          status: 'unclear',
          decisionType: 'unresolved',
          label: `Ambiguous phrase ("${v.phrase}")`,
          value: null,
          quote: {
            text: v.phrase,
            start: v.start,
            end: v.end,
          },
          reason: v.whyAmbiguous,
          priority:
            v.dimension === 'Timeline and deadlines' || v.dimension === 'Budget'
              ? 'P1'
              : 'P2',
          agreement: null,
          source: 'request',
          suggestedClarification: v.targetedQuestion,
          verification: {
            quoteVerified: true,
            valueVerified: true,
            crossCheckPassed: null,
            demoted: false,
            proposedInterpretation: v.phrase,
            demotionReasons: [],
          },
          clientReplyNote: null,
        });
        verifiedQuoteCount++;
        totalQuoteCount++;
      }
    }

    // Step 8: Conflict Detection (may demote conflicted confirmed findings to unclear!)
    const preConflictDemotions = verifiedFindings.filter((f) => f.verification.demoted).length;
    const conflicts = detectConflicts(
      s2.originalRequest,
      verifiedFindings,
      s2.aiConflictHints
    );
    const postConflictDemotions = verifiedFindings.filter((f) => f.verification.demoted).length;
    demotedCount += Math.max(0, postConflictDemotions - preConflictDemotions);

    // Step 9: Fixed 12-Dimension Gap Check
    const { gaps, missingFindings, conditionalQuestions } =
      evaluateTwelveDimensionGaps(s2.originalRequest, verifiedFindings);

    const allFindings = [...verifiedFindings, ...missingFindings];

    stages.push({
      name: '12-dimension gap & conflict analysis',
      actor: 'Code',
      status: 'completed',
      detail: `Evaluated all 12 required dimensions (${missingFindings.length} missing) and detected ${conflicts.length} conflict(s).`,
    });

    // Step 10: Prioritised Questions + Readiness + Brief + Checklist
    const questions = generatePrioritisedQuestions({
      findings: allFindings,
      gaps,
      conflicts,
      vagueMatches,
      conditionalQuestions,
    });

    const readiness = calculateReadiness(questions);

    const brief = generateProjectBrief({
      originalRequest: s2.originalRequest,
      findings: allFindings,
      gaps,
      projectTitleCandidate: s2.projectTitleCandidate,
    });

    const checklist = generateDeliverablesChecklist(allFindings, questions);

    stages.push({
      name: 'Brief, checklist & question synthesis',
      actor: 'Code',
      status: 'completed',
      detail: `Prepared verified brief, ${checklist.length} checklist items, and ${questions.length} prioritised questions.`,
    });

    const response: ReviewResponse = {
      originalRequest: s2.originalRequest,
      detectedLanguage: s2.detectedLanguage,
      analysisMode: s2.analysisMode,
      findings: allFindings,
      verifiedQuoteCount,
      totalQuoteCount,
      demotedCount,
      agreementInformation: overallAgreement,
      verificationMetrics: {
        totalProposedFindings: consolidated.length,
        verifiedQuoteCount,
        rejectedQuoteCount,
        demotedCount,
        unsupportedConcreteValuesRejected,
        runsRequested: s2.runsRequested,
        runsCompleted: s2.runsCompleted,
        targetedReExtractionRuns,
        crossCheckPerformed,
        crossCheckRejectedCount,
      },
      pipelineStages: stages,
      gaps,
      conflicts,
      questions,
      readiness,
      brief,
      checklist,
      warnings,
      analyzedAt: new Date().toISOString(),
    };

    return ReviewResponseSchema.parse(response);
  });
}

export async function runReviewPipeline(
  input: PipelineInput
): Promise<ReviewResponse> {
  const pipeline = RunnableSequence.from([
    buildInputGuardStage(),
    buildExtractionStage(),
    buildVerificationAndAnalysisStage(),
  ]);

  return pipeline.invoke(input);
}

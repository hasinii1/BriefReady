import { EVALUATION_FIXTURES, type EvaluationFixture } from '@/lib/eval/fixtures';
import { runReviewPipeline } from '@/lib/analysis/pipeline';
import type { ReviewResponse } from '@/lib/validation/schemas';

export interface FixtureEvalResult {
  id: string;
  title: string;
  category: EvaluationFixture['category'];
  passed: boolean;
  failures: string[];
  falseConfirmedCount: number;
  unsupportedConcreteValues: number;
  verifiedQuotes: number;
  totalQuotes: number;
  demotedCount: number;
  conflictsDetected: number;
  missingCount: number;
  duplicateQuestions: number;
}

export interface EvaluationSummaryReport {
  totalCases: number;
  passedCases: number;
  failedCases: number;
  totalFalseConfirmed: number;
  falseConfirmedRate: number;
  totalUnsupportedConcreteValues: number;
  totalVerifiedQuotes: number;
  totalProposedQuotes: number;
  quoteVerificationAccuracy: number;
  negationPassed: number;
  negationTotal: number;
  conflictPassed: number;
  conflictTotal: number;
  totalDuplicateQuestions: number;
  results: FixtureEvalResult[];
  executedAt: string;
}

function countDuplicateQuestions(review: ReviewResponse): number {
  const seen = new Set<string>();
  let dupes = 0;
  for (const q of review.questions) {
    const key = q.question.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    if (seen.has(key)) dupes++;
    seen.add(key);
  }
  return dupes;
}

export async function runEvaluationSuite(
  fixtures: EvaluationFixture[] = EVALUATION_FIXTURES
): Promise<EvaluationSummaryReport> {
  const results: FixtureEvalResult[] = [];

  for (const fx of fixtures) {
    const review = await runReviewPipeline({
      requestText: fx.requestText,
      preferFallback: true,
    });

    const failures: string[] = [];
    let falseConfirmedCount = 0;

    // Universal invariant 1: Every confirmed finding must have a verified quote matching original text
    for (const f of review.findings) {
      if (f.status === 'confirmed') {
        if (!f.quote || !f.verification.quoteVerified) {
          falseConfirmedCount++;
          failures.push(`Confirmed finding "${f.label}" lacked a verified quote.`);
        } else {
          const slice = review.originalRequest.slice(f.quote.start, f.quote.end);
          if (slice !== f.quote.text) {
            failures.push(`Quote offset mismatch for "${f.label}".`);
          }
        }
      }
      if (f.status === 'missing' && f.quote !== null) {
        failures.push(`Missing finding "${f.dimension}" had a non-null quote.`);
      }
    }

    // Universal invariant 2: Checklist confirmed items must come only from confirmed findings
    const confirmedFindingTexts = new Set(
      review.findings
        .filter((f) => f.status === 'confirmed' && f.value)
        .map((f) => `${f.dimension}: ${f.value}`.toLowerCase())
    );
    for (const chk of review.checklist) {
      if (chk.category === 'confirmed' && !confirmedFindingTexts.has(chk.text.toLowerCase())) {
        failures.push(`Checklist confirmed item "${chk.text}" not backed by confirmed finding.`);
      }
    }

    // Fixture-specific assertions
    const exp = fx.expectations;
    const confirmedValuesJoined = review.findings
      .filter((f) => f.status === 'confirmed' && f.value)
      .map((f) => f.value!.toLowerCase())
      .join(' | ');

    if (exp.mustNotConfirmTerms) {
      for (const term of exp.mustNotConfirmTerms) {
        if (confirmedValuesJoined.includes(term.toLowerCase())) {
          falseConfirmedCount++;
          failures.push(`Forbidden term "${term}" appeared in confirmed values.`);
        }
      }
    }

    if (exp.mustConfirmDeliverable) {
      const hasDeliv = review.findings.some(
        (f) => f.dimension === 'Deliverables' && f.status === 'confirmed'
      );
      if (!hasDeliv) {
        failures.push('Expected a confirmed Deliverable finding.');
      }
    }

    if (exp.expectNoConfirmedAtAll) {
      const anyConf = review.findings.some((f) => f.status === 'confirmed');
      if (anyConf) {
        falseConfirmedCount++;
        failures.push('Expected zero confirmed findings.');
      }
    }

    if (exp.expectExplicitExclusion) {
      const hasExcl = review.findings.some(
        (f) => f.status === 'confirmed' && f.decisionType === 'explicitly_excluded'
      );
      if (!hasExcl) {
        failures.push('Expected an explicitly_excluded confirmed finding.');
      }
    }

    if (exp.expectClientResponsibility) {
      const hasResp = review.findings.some(
        (f) => f.status === 'confirmed' && f.decisionType === 'existing_responsibility'
      );
      if (!hasResp) {
        failures.push('Expected an existing_responsibility confirmed finding.');
      }
    }

    if (exp.expectConflictDetected && review.conflicts.length === 0) {
      failures.push('Expected conflict detection to flag a contradiction.');
    }

    const missingCount = review.gaps.filter((g) => g.status === 'missing').length;
    if (exp.minMissingDimensions !== undefined && missingCount < exp.minMissingDimensions) {
      failures.push(
        `Expected at least ${exp.minMissingDimensions} missing dimensions, got ${missingCount}.`
      );
    }

    if (
      exp.expectInjectionWarning &&
      !review.warnings.some((w) => w.toLowerCase().includes('prompt-injection'))
    ) {
      failures.push('Expected prompt-injection security warning.');
    }

    if (
      exp.expectNonEnglishWarning &&
      !review.warnings.some((w) => w.toLowerCase().includes('non-english'))
    ) {
      failures.push('Expected non-English limitation warning.');
    }

    const dupes = countDuplicateQuestions(review);
    if (dupes > 0) {
      failures.push(`Detected ${dupes} duplicate question(s).`);
    }

    results.push({
      id: fx.id,
      title: fx.title,
      category: fx.category,
      passed: failures.length === 0,
      failures,
      falseConfirmedCount,
      unsupportedConcreteValues: review.verificationMetrics.unsupportedConcreteValuesRejected,
      verifiedQuotes: review.verifiedQuoteCount,
      totalQuotes: review.totalQuoteCount,
      demotedCount: review.demotedCount,
      conflictsDetected: review.conflicts.length,
      missingCount,
      duplicateQuestions: dupes,
    });
  }

  const totalCases = results.length;
  const passedCases = results.filter((r) => r.passed).length;
  const totalFalseConfirmed = results.reduce((acc, r) => acc + r.falseConfirmedCount, 0);
  const totalUnsupportedConcreteValues = results.reduce(
    (acc, r) => acc + r.unsupportedConcreteValues,
    0
  );
  const totalVerifiedQuotes = results.reduce((acc, r) => acc + r.verifiedQuotes, 0);
  const totalProposedQuotes = results.reduce((acc, r) => acc + r.totalQuotes, 0);
  const negationResults = results.filter((r) => r.category === 'negation');
  const conflictResults = results.filter((r) => r.category === 'conflict');

  return {
    totalCases,
    passedCases,
    failedCases: totalCases - passedCases,
    totalFalseConfirmed,
    falseConfirmedRate: totalCases > 0 ? totalFalseConfirmed / totalCases : 0,
    totalUnsupportedConcreteValues,
    totalVerifiedQuotes,
    totalProposedQuotes,
    quoteVerificationAccuracy:
      totalProposedQuotes > 0 ? totalVerifiedQuotes / totalProposedQuotes : 1,
    negationPassed: negationResults.filter((r) => r.passed).length,
    negationTotal: negationResults.length,
    conflictPassed: conflictResults.filter((r) => r.passed).length,
    conflictTotal: conflictResults.length,
    totalDuplicateQuestions: results.reduce((acc, r) => acc + r.duplicateQuestions, 0),
    results,
    executedAt: new Date().toISOString(),
  };
}

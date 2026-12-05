import { describe, it, expect } from 'vitest';
import { runEvaluationSuite } from '@/lib/eval/runner';

describe('26-Fixture Evaluation Harness', () => {
  it('passes all 26 fixtures with 0 false-Confirmed and 100% quote verification', async () => {
    const report = await runEvaluationSuite();

    console.info('\n=== BRIEFREADY EVALUATION REPORT ===');
    console.info(`Total cases: ${report.totalCases}`);
    console.info(`Passed cases: ${report.passedCases}`);
    console.info(`Failed cases: ${report.failedCases}`);
    console.info(`False-Confirmed count: ${report.totalFalseConfirmed}`);
    console.info(`False-Confirmed rate: ${(report.falseConfirmedRate * 100).toFixed(2)}%`);
    console.info(`Unsupported concrete values blocked: ${report.totalUnsupportedConcreteValues}`);
    console.info(
      `Quote verification: ${report.totalVerifiedQuotes}/${report.totalProposedQuotes} (${(report.quoteVerificationAccuracy * 100).toFixed(2)}%)`
    );
    console.info(`Negation cases passed: ${report.negationPassed}/${report.negationTotal}`);
    console.info(`Conflict cases passed: ${report.conflictPassed}/${report.conflictTotal}`);
    console.info(`Duplicate questions: ${report.totalDuplicateQuestions}`);

    if (report.failedCases > 0) {
      const failed = report.results.filter((r) => !r.passed);
      console.error('Failed fixtures:', JSON.stringify(failed, null, 2));
    }

    expect(report.totalCases).toBeGreaterThanOrEqual(25);
    expect(report.failedCases).toBe(0);
    expect(report.totalFalseConfirmed).toBe(0);
    expect(report.quoteVerificationAccuracy).toBe(1);
    expect(report.totalDuplicateQuestions).toBe(0);
  });
});

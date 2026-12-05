import { describe, it, expect, vi, afterEach } from 'vitest';
import { JUDGE_DEMO_SCENARIOS } from '@/lib/demo/examples';
import { ReviewResponseSchema } from '@/lib/validation/schemas';
import { buildBriefMarkdown } from '@/lib/generation/export';
import * as geminiMod from '@/lib/ai/gemini';
import { runReviewPipeline } from '@/lib/analysis/pipeline';

describe('Cached Judge Demo Scenarios & Failure Resilience', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates all 8 Judge Demo scenarios (A-H) against strict ReviewResponseSchema', () => {
    expect(JUDGE_DEMO_SCENARIOS).toHaveLength(8);
    for (const sc of JUDGE_DEMO_SCENARIOS) {
      const parsed = ReviewResponseSchema.safeParse(sc.cachedResult);
      expect(parsed.success).toBe(true);
      expect(sc.cachedResult.analysisMode).toBe('cached_demo');

      for (const f of sc.cachedResult.findings) {
        if (f.status === 'confirmed') {
          expect(f.quote).not.toBeNull();
          expect(
            sc.cachedResult.originalRequest.slice(f.quote!.start, f.quote!.end)
          ).toBe(f.quote!.text);
        }
      }

      const md = buildBriefMarkdown({
        review: sc.cachedResult,
        brief: sc.cachedResult.brief,
        checklist: sc.cachedResult.checklist,
        questions: sc.cachedResult.questions,
      });
      expect(md).toContain(sc.cachedResult.brief.projectTitle);
      expect(md).toContain('None accepted');
    }
  });

  it('gracefully falls back when Gemini fails with QUOTA_EXHAUSTED', async () => {
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockRejectedValue(
      new geminiMod.GeminiClientError(
        'QUOTA_EXHAUSTED',
        'Gemini API quota limit reached. Switched to deterministic fallback analyzer.'
      )
    );

    const res = await runReviewPipeline({
      requestText: 'Build a modern website quickly.',
      consistencyRuns: 3,
    });

    expect(res.analysisMode).toBe('fallback');
    expect(res.warnings.some((w) => w.toLowerCase().includes('fallback'))).toBe(true);
    expect(res.findings.some((f) => f.status === 'confirmed' && f.value === 'Website')).toBe(true);
  });

  it('demotes AI-proposed unsupported confirmed findings when live AI returns hallucinated numbers', async () => {
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockImplementation(async (params) => {
      // Cross-check prompt vs extraction prompt
      if (params.systemInstruction.includes('strict requirement auditor')) {
        return {
          results: [{ index: 0, supportedByQuoteAlone: true, reason: 'looks ok' }],
        } as never;
      }
      return {
        items: [
          {
            dimension: 'Deliverables',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Website',
            value: 'Website',
            quoteText: 'website',
            reason: 'Explicitly requested.',
          },
          {
            dimension: 'Pages or components',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Page count hallucination',
            value: '5 pages',
            quoteText: 'modern website',
            reason: 'Hallucinated 5 pages.',
          },
          {
            dimension: 'Budget',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Fabricated quote',
            value: '$2,500',
            quoteText: 'budget is $2,500',
            reason: 'Not in request at all.',
          },
        ],
        detectedLanguage: 'English',
        projectTitleCandidate: null,
        conflictHints: [],
      } as never;
    });

    const res = await runReviewPipeline({
      requestText: 'Build a modern website quickly.',
      consistencyRuns: 3,
    });

    expect(res.analysisMode).toBe('live_ai');
    const confirmed = res.findings.filter((f) => f.status === 'confirmed');
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0].value).toBe('Website');
    expect(res.demotedCount).toBeGreaterThanOrEqual(2);
    expect(res.verificationMetrics.rejectedQuoteCount).toBe(1);
    expect(res.verificationMetrics.unsupportedConcreteValuesRejected).toBeGreaterThanOrEqual(1);
  });

  it('preserves atomic e-commerce findings across live Gemini extraction runs', async () => {
    const request =
      'Need an e-commerce store to sell handmade ceramic mugs and bowls. Customers need user accounts and a checkout page. Please make it attractive and professional. Launch goal is 30 November 2026.';
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockImplementation(async (params) => {
      if (params.systemInstruction.includes('strict requirement auditor')) {
        return {
          results: [
            { index: 0, supportedByQuoteAlone: true, reason: 'Store is explicit.' },
            { index: 1, supportedByQuoteAlone: true, reason: 'Goal is explicit.' },
            { index: 2, supportedByQuoteAlone: true, reason: 'Accounts are explicit.' },
            { index: 3, supportedByQuoteAlone: true, reason: 'Checkout is explicit.' },
            { index: 4, supportedByQuoteAlone: true, reason: 'Launch goal is explicit.' },
          ],
        } as never;
      }

      return {
        items: [
          {
            dimension: 'Deliverables',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'E-commerce store',
            value: 'E-commerce store',
            quoteText: 'e-commerce store',
            reason: 'Explicit deliverable.',
          },
          {
            dimension: 'Target audience and project goal',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Project goal',
            value: 'Sell handmade ceramic mugs and bowls',
            quoteText: 'sell handmade ceramic mugs and bowls',
            reason: 'Explicit project goal.',
          },
          {
            dimension: 'Features and functionality',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Customer user accounts',
            value: 'Customer user accounts',
            quoteText: 'user accounts',
            reason: 'Explicit feature.',
          },
          {
            dimension: 'Pages or components',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Checkout page',
            value: 'Checkout page',
            quoteText: 'checkout page',
            reason: 'Explicit page.',
          },
          {
            dimension: 'Timeline and deadlines',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Launch goal',
            value: 'Launch goal: 30 November 2026',
            quoteText: 'Launch goal is 30 November 2026',
            reason: 'Launch goal date is stated.',
          },
        ],
        detectedLanguage: 'English',
        projectTitleCandidate: 'E-commerce store',
        conflictHints: [],
      } as never;
    });

    const res = await runReviewPipeline({
      requestText: request,
      consistencyRuns: 3,
    });

    expect(res.analysisMode).toBe('live_ai');
    const confirmed = res.findings.filter((f) => f.status === 'confirmed');
    expect(confirmed.some((f) => f.value === 'E-commerce store')).toBe(true);
    expect(confirmed.some((f) => f.value === 'Sell handmade ceramic mugs and bowls')).toBe(true);
    expect(confirmed.some((f) => f.value === 'Customer user accounts')).toBe(true);
    expect(confirmed.some((f) => f.value === 'Checkout page')).toBe(true);
    expect(
      confirmed.some((f) => f.value === 'Launch goal: 30 November 2026')
    ).toBe(true);
  });

  it('splits model-grouped website evidence before three-run agreement', async () => {
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockImplementation(async (params) => {
      if (params.systemInstruction.includes('strict requirement auditor')) {
        return {
          results: [{ index: 0, supportedByQuoteAlone: true, reason: 'Website is explicit.' }],
        } as never;
      }

      return {
        items: [
          {
            dimension: 'Deliverables',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Website build',
            value: 'Website',
            quoteText: 'Build a modern website quickly.',
            reason: 'The client requested a website.',
          },
        ],
        detectedLanguage: 'English',
        projectTitleCandidate: null,
        conflictHints: [],
      } as never;
    });

    const res = await runReviewPipeline({
      requestText: 'Build a modern website quickly.',
      consistencyRuns: 3,
    });

    const website = res.findings.find(
      (f) => f.dimension === 'Deliverables' && f.value === 'Website'
    );
    expect(website?.status).toBe('confirmed');
    expect(website?.quote?.text).toBe('website');
    expect(website?.agreement?.agreedRuns).toBe(3);
    expect(
      res.findings.some((f) => f.status === 'unclear' && f.quote?.text === 'modern')
    ).toBe(true);
    expect(
      res.findings.some((f) => f.status === 'unclear' && f.quote?.text === 'quickly')
    ).toBe(true);
  });

  it('normalizes business context without treating it as audience in live mode', async () => {
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockImplementation(async (params) => {
      if (params.systemInstruction.includes('strict requirement auditor')) {
        return {
          results: [
            { index: 0, supportedByQuoteAlone: true, reason: 'Deliverable is explicit.' },
            { index: 1, supportedByQuoteAlone: true, reason: 'Context is explicit.' },
          ],
        } as never;
      }

      return {
        items: [
          {
            dimension: 'Deliverables',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Logo and branding package',
            value: 'Logo and branding package',
            quoteText: 'logo and branding package',
            reason: 'Deliverable is stated.',
          },
          {
            dimension: 'Target audience and project goal',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Consulting studio context',
            value: 'consulting studio',
            quoteText: 'consulting studio',
            reason: 'Business context is stated.',
          },
        ],
        detectedLanguage: 'English',
        projectTitleCandidate: null,
        conflictHints: [],
      } as never;
    });

    const res = await runReviewPipeline({
      requestText:
        'Looking for a logo and branding package for my consulting studio.',
      consistencyRuns: 3,
    });

    expect(
      res.findings.some(
        (f) =>
          f.status === 'confirmed' &&
          f.label === 'Client/business context' &&
          f.value === 'Consulting studio'
      )
    ).toBe(true);
    expect(
      res.findings.some(
        (f) =>
          f.status === 'missing' && f.label === 'Target audience not specified'
      )
    ).toBe(true);
    expect(res.brief.overview).toContain(
      'Client/business context: Consulting studio'
    );
    expect(res.brief.overview).toContain('Target audience: To be confirmed.');
  });

  it('canonicalizes a live explicit exclusion value against its verified quote', async () => {
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockImplementation(async (params) => {
      if (params.systemInstruction.includes('strict requirement auditor')) {
        return {
          results: [{ index: 0, supportedByQuoteAlone: true, reason: 'Exclusion is explicit.' }],
        } as never;
      }

      return {
        items: [
          {
            dimension: 'Features and functionality',
            proposedStatus: 'confirmed',
            decisionType: 'explicitly_excluded',
            label: 'Online payment',
            value: 'none',
            quoteText: 'We do not need online payment.',
            reason: 'The client excluded online payment.',
          },
        ],
        detectedLanguage: 'English',
        projectTitleCandidate: null,
        conflictHints: [],
      } as never;
    });

    const res = await runReviewPipeline({
      requestText: 'Build a restaurant website. We do not need online payment.',
      consistencyRuns: 3,
    });

    expect(
      res.findings.some(
        (f) =>
          f.status === 'confirmed' &&
          f.decisionType === 'explicitly_excluded' &&
          f.value === 'Online payment excluded'
      )
    ).toBe(true);
  });

  it('only accepts a missed deterministic candidate after unanimous targeted re-extraction', async () => {
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockImplementation(async (params) => {
      if (params.systemInstruction.includes('strict requirement auditor')) {
        return {
          results: [{ index: 0, supportedByQuoteAlone: true, reason: 'Mobile app is explicit.' }],
        } as never;
      }

      if (params.systemInstruction.includes('targeted independent re-extraction')) {
        return {
          items: [
            {
              dimension: 'Deliverables',
              proposedStatus: 'confirmed',
              decisionType: 'required',
              label: 'Mobile app',
              value: 'Mobile app',
              quoteText: 'mobile app',
              reason: 'The client explicitly requests a mobile app.',
            },
          ],
          detectedLanguage: 'English',
          projectTitleCandidate: null,
          conflictHints: [],
        } as never;
      }

      return {
        items: [],
        detectedLanguage: 'English',
        projectTitleCandidate: null,
        conflictHints: [],
      } as never;
    });

    const res = await runReviewPipeline({
      requestText: 'Build a mobile app.',
      consistencyRuns: 3,
    });

    const mobileApp = res.findings.find(
      (f) => f.dimension === 'Deliverables' && f.value === 'Mobile app'
    );
    expect(mobileApp?.status).toBe('confirmed');
    expect(mobileApp?.agreement).toMatchObject({
      agreedRuns: 3,
      totalRuns: 3,
    });
    expect(res.verificationMetrics.targetedReExtractionRuns).toBe(3);
    expect(
      res.pipelineStages.some((stage) =>
        stage.name.includes('Targeted requirement re-extraction')
      )
    ).toBe(true);
  });

  it('preserves a stated launch goal when live extraction quotes only the date', async () => {
    vi.spyOn(geminiMod, 'isGeminiConfigured').mockReturnValue(true);
    vi.spyOn(geminiMod, 'generateStructuredWithGemini').mockImplementation(async (params) => {
      if (params.systemInstruction.includes('strict requirement auditor')) {
        return {
          results: [{ index: 0, supportedByQuoteAlone: true, reason: 'The date is explicit.' }],
        } as never;
      }

      return {
        items: [
          {
            dimension: 'Timeline and deadlines',
            proposedStatus: 'confirmed',
            decisionType: 'required',
            label: 'Launch date',
            value: '30 November 2026',
            quoteText: '30 November 2026',
            reason: 'A date is stated.',
          },
        ],
        detectedLanguage: 'English',
        projectTitleCandidate: null,
        conflictHints: [],
      } as never;
    });

    const res = await runReviewPipeline({
      requestText: 'Launch goal is 30 November 2026.',
      consistencyRuns: 3,
    });

    const launchGoal = res.findings.find(
      (f) => f.dimension === 'Timeline and deadlines' && f.status === 'confirmed'
    );
    expect(launchGoal?.value).toBe('Launch goal: 30 November 2026');
    expect(launchGoal?.quote?.text).toBe('Launch goal is 30 November 2026');
    expect(launchGoal?.agreement?.agreedRuns).toBe(3);
  });
});

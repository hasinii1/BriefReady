import { z } from 'zod';

export const DIMENSIONS = [
  'Deliverables',
  'Pages or components',
  'Features and functionality',
  'Content and content provider',
  'Responsibilities',
  'Timeline and deadlines',
  'Budget',
  'Technical constraints',
  'Design and visual direction',
  'Target audience and project goal',
  'Approval process and definition of done',
  'Hosting, deployment and maintenance',
] as const;

export type DimensionName = (typeof DIMENSIONS)[number];

export const DimensionSchema = z.enum(DIMENSIONS);

export const FindingStatusSchema = z.enum(['confirmed', 'unclear', 'missing']);
export type FindingStatus = z.infer<typeof FindingStatusSchema>;

export const DecisionTypeSchema = z.enum([
  'required',
  'explicitly_excluded',
  'existing_responsibility',
  'unresolved',
]);
export type DecisionType = z.infer<typeof DecisionTypeSchema>;

export const PrioritySchema = z.enum(['P1', 'P2', 'P3']);
export type Priority = z.infer<typeof PrioritySchema>;

export const SourceSchema = z.enum(['request', 'client_reply']);
export type FindingSource = z.infer<typeof SourceSchema>;

export const QuoteSpanSchema = z.object({
  text: z.string().min(1),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});
export type QuoteSpan = z.infer<typeof QuoteSpanSchema>;

export const AgreementSchema = z.object({
  agreedRuns: z.number().int().nonnegative(),
  totalRuns: z.number().int().positive(),
  label: z.string(),
});
export type AgreementInfo = z.infer<typeof AgreementSchema>;

export const VerificationTraceSchema = z.object({
  quoteVerified: z.boolean(),
  valueVerified: z.boolean(),
  crossCheckPassed: z.boolean().nullable(),
  demoted: z.boolean(),
  originalProposedStatus: FindingStatusSchema.optional(),
  proposedInterpretation: z.string().optional(),
  demotionReasons: z.array(z.string()),
});
export type VerificationTrace = z.infer<typeof VerificationTraceSchema>;

export const ClientReplyNoteSchema = z.object({
  replyText: z.string(),
  previousStatus: FindingStatusSchema,
  previousValue: z.string().nullable(),
  changeType: z.enum(['clarification', 'contradiction', 'confirmation']),
  reviewedAt: z.string(),
});

export const FindingSchema = z.object({
  id: z.string(),
  dimension: DimensionSchema,
  status: FindingStatusSchema,
  decisionType: DecisionTypeSchema,
  label: z.string().min(1),
  value: z.string().nullable(),
  quote: QuoteSpanSchema.nullable(),
  reason: z.string().min(1),
  priority: PrioritySchema,
  agreement: AgreementSchema.nullable(),
  source: SourceSchema,
  suggestedClarification: z.string().optional(),
  verification: VerificationTraceSchema,
  clientReplyNote: ClientReplyNoteSchema.nullable().optional(),
});
export type Finding = z.infer<typeof FindingSchema>;

// Raw AI extraction item before deterministic verification
export const RawAIExtractionItemSchema = z.object({
  dimension: DimensionSchema,
  proposedStatus: z.enum(['confirmed', 'unclear']),
  decisionType: DecisionTypeSchema,
  label: z.string().min(1),
  value: z.string().nullable(),
  quoteText: z.string(),
  reason: z.string().min(1),
  suggestedClarification: z.string().optional(),
});

export const RawAIExtractionResponseSchema = z.object({
  items: z.array(RawAIExtractionItemSchema),
  detectedLanguage: z.string().optional(),
  projectTitleCandidate: z.string().nullable().optional(),
  conflictHints: z
    .array(
      z.object({
        dimension: DimensionSchema,
        quoteA: z.string(),
        quoteB: z.string(),
        explanation: z.string(),
      })
    )
    .optional(),
});
export type RawAIExtractionResponse = z.infer<typeof RawAIExtractionResponseSchema>;
export type RawAIExtractionItem = z.infer<typeof RawAIExtractionItemSchema>;

export const CrossCheckItemResultSchema = z.object({
  index: z.number().int().nonnegative(),
  supportedByQuoteAlone: z.boolean(),
  reason: z.string(),
});

export const CrossCheckResponseSchema = z.object({
  results: z.array(CrossCheckItemResultSchema),
});

export const GapItemSchema = z.object({
  dimension: DimensionSchema,
  status: FindingStatusSchema,
  decisionType: DecisionTypeSchema,
  whyItMatters: z.string(),
  whatNeedsDecision: z.string(),
  conditionalContext: z.string().optional(),
  priority: PrioritySchema,
});
export type GapItem = z.infer<typeof GapItemSchema>;

export const ConflictItemSchema = z.object({
  id: z.string(),
  dimension: DimensionSchema,
  title: z.string(),
  quoteA: QuoteSpanSchema,
  quoteB: QuoteSpanSchema,
  explanation: z.string(),
  clarificationQuestion: z.string(),
  priority: PrioritySchema,
});
export type ConflictItem = z.infer<typeof ConflictItemSchema>;

export const ClientQuestionSchema = z.object({
  id: z.string(),
  question: z.string().min(1),
  dimension: DimensionSchema,
  priority: PrioritySchema,
  reason: z.string(),
  relatedEvidence: z.string().nullable(),
  blocksInitiation: z.boolean(),
  sourceTag: z.enum(['missing_dimension', 'unclear_phrase', 'vague_word', 'conflict', 'conditional']),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const ReadinessSchema = z.object({
  status: z.enum(['not_ready', 'clarification_required', 'ready_based_on_confirmed']),
  priority1Blockers: z.number().int().nonnegative(),
  priority2Count: z.number().int().nonnegative(),
  priority3Count: z.number().int().nonnegative(),
  headline: z.string(),
  explanation: z.string(),
});
export type ReadinessInfo = z.infer<typeof ReadinessSchema>;

export const BriefSectionSchema = z.object({
  projectTitle: z.string(),
  projectTitleEvidence: z.string().nullable(),
  overview: z.string(),
  confirmedDeliverables: z.array(z.string()),
  explicitlyExcluded: z.array(z.string()),
  existingClientResponsibilities: z.array(z.string()),
  confirmedFeatures: z.array(z.string()),
  confirmedContentDetails: z.string(),
  confirmedTimeline: z.string(),
  confirmedBudget: z.string(),
  confirmedTechnicalRequirements: z.string(),
  unresolvedDecisions: z.array(z.string()),
  assumptionsPolicy: z.literal('None accepted — only verified client statements are treated as confirmed facts.'),
});
export type ProjectBriefData = z.infer<typeof BriefSectionSchema>;

export const ChecklistItemSchema = z.object({
  id: z.string(),
  text: z.string(),
  category: z.enum(['confirmed', 'blocked']),
  dimension: DimensionSchema,
  evidenceQuote: z.string().nullable(),
  completed: z.boolean(),
  userEdited: z.boolean().optional(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const VerificationMetricsSchema = z.object({
  totalProposedFindings: z.number().int().nonnegative(),
  verifiedQuoteCount: z.number().int().nonnegative(),
  rejectedQuoteCount: z.number().int().nonnegative(),
  demotedCount: z.number().int().nonnegative(),
  unsupportedConcreteValuesRejected: z.number().int().nonnegative(),
  runsRequested: z.number().int().nonnegative(),
  runsCompleted: z.number().int().nonnegative(),
  targetedReExtractionRuns: z.number().int().nonnegative().optional(),
  crossCheckPerformed: z.boolean(),
  crossCheckRejectedCount: z.number().int().nonnegative(),
});
export type VerificationMetrics = z.infer<typeof VerificationMetricsSchema>;

export const AnalysisModeSchema = z.enum(['live_ai', 'fallback', 'cached_demo']);
export type AnalysisMode = z.infer<typeof AnalysisModeSchema>;

export const PipelineStageSchema = z.object({
  name: z.string(),
  actor: z.enum(['Code', 'AI', 'AI + Code']),
  status: z.enum(['completed', 'skipped', 'fallback']),
  detail: z.string(),
});
export type PipelineStage = z.infer<typeof PipelineStageSchema>;

export const ReviewResponseSchema = z.object({
  originalRequest: z.string(),
  detectedLanguage: z.string(),
  analysisMode: AnalysisModeSchema,
  findings: z.array(FindingSchema),
  verifiedQuoteCount: z.number().int().nonnegative(),
  totalQuoteCount: z.number().int().nonnegative(),
  demotedCount: z.number().int().nonnegative(),
  agreementInformation: AgreementSchema.nullable(),
  verificationMetrics: VerificationMetricsSchema,
  pipelineStages: z.array(PipelineStageSchema),
  gaps: z.array(GapItemSchema),
  conflicts: z.array(ConflictItemSchema),
  questions: z.array(ClientQuestionSchema),
  readiness: ReadinessSchema,
  brief: BriefSectionSchema,
  checklist: z.array(ChecklistItemSchema),
  warnings: z.array(z.string()),
  analyzedAt: z.string(),
});
export type ReviewResponse = z.infer<typeof ReviewResponseSchema>;

export const ReviewRequestInputSchema = z.object({
  requestText: z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .min(5, 'Please enter at least 5 characters describing the client request.')
        .max(12000, 'Client request exceeds maximum length of 12,000 characters.')
    ),
  consistencyRuns: z.number().int().min(1).max(3).optional(),
  preferFallback: z.boolean().optional(),
});
export type ReviewRequestInput = z.infer<typeof ReviewRequestInputSchema>;

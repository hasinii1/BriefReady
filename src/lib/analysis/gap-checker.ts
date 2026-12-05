import {
  DIMENSIONS,
  type DimensionName,
  type Finding,
  type GapItem,
  type Priority,
} from '@/lib/validation/schemas';

interface DimensionSpec {
  priority: Priority;
  whyItMatters: string;
  whatNeedsDecision: string;
}

const DIMENSION_SPECS: Record<DimensionName, DimensionSpec> = {
  Deliverables: {
    priority: 'P1',
    whyItMatters: 'Without clear deliverables, scope and final handoff items cannot be agreed upon.',
    whatNeedsDecision: 'Specify exactly what outputs are expected (e.g., website, web app, mobile app, brand kit).',
  },
  'Pages or components': {
    priority: 'P1',
    whyItMatters: 'The number and purpose of pages or screens directly determine design and development effort.',
    whatNeedsDecision: 'List the required pages, views, or core modules.',
  },
  'Features and functionality': {
    priority: 'P1',
    whyItMatters: 'Interactive features (forms, checkout, login, search) drive architecture and cost.',
    whatNeedsDecision: 'Confirm all required interactive workflows and any features explicitly out of scope.',
  },
  'Content and content provider': {
    priority: 'P2',
    whyItMatters: 'Projects frequently stall when it is unclear who writes copy, supplies photos, or creates media.',
    whatNeedsDecision: 'Clarify who will provide text copy, product data, images, and brand assets—and when.',
  },
  Responsibilities: {
    priority: 'P2',
    whyItMatters: 'Shared tasks (domain setup, third-party accounts, testing) cause delays if ownership is unassigned.',
    whatNeedsDecision: 'Define which responsibilities belong to the client versus the delivery team.',
  },
  'Timeline and deadlines': {
    priority: 'P1',
    whyItMatters: 'Schedule expectations determine staffing, phasing, and feasibility.',
    whatNeedsDecision: 'Provide a target launch date or key milestone dates.',
  },
  Budget: {
    priority: 'P1',
    whyItMatters: 'Budget boundaries determine technical approach, scope options, and build-vs-buy choices.',
    whatNeedsDecision: 'Confirm an approved budget or acceptable investment range.',
  },
  'Technical constraints': {
    priority: 'P2',
    whyItMatters: 'Required tech stacks, CMS preferences, integrations, or compliance rules constrain implementation.',
    whatNeedsDecision: 'Specify any required platforms, languages, CMS, APIs, or browser/device targets.',
  },
  'Design and visual direction': {
    priority: 'P2',
    whyItMatters: 'Subjective design words lead to rework if branding guidelines or examples are missing.',
    whatNeedsDecision: 'Share brand guidelines, existing logo/colors, or 2–3 reference sites you prefer.',
  },
  'Target audience and project goal': {
    priority: 'P2',
    whyItMatters: 'Understanding who uses the product and the business objective guides UX and messaging decisions.',
    whatNeedsDecision: 'Describe your primary users and the main goal this project should achieve.',
  },
  'Approval process and definition of done': {
    priority: 'P3',
    whyItMatters: 'Unclear sign-off rules and revision limits cause endless revision cycles.',
    whatNeedsDecision: 'Confirm who approves deliverables, how feedback is consolidated, and how many revision rounds apply.',
  },
  'Hosting, deployment and maintenance': {
    priority: 'P2',
    whyItMatters: 'Launch readiness depends on knowing where the system will be hosted and who maintains it afterward.',
    whatNeedsDecision: 'Clarify hosting provider, domain ownership, deployment access, and post-launch support expectations.',
  },
};

export interface ConditionalCheck {
  triggerPattern: RegExp;
  exclusionPattern?: RegExp;
  label: string;
  dimension: DimensionName;
  priority: Priority;
  questions: string[];
}

const CONDITIONAL_CHECKS: ConditionalCheck[] = [
  {
    triggerPattern: /\b(?:logo\s+and\s+branding|brand\s+identity|branding\s+package)\b/i,
    label: 'Branding project detected',
    dimension: 'Deliverables',
    priority: 'P2',
    questions: [
      'Which items should the branding package include, such as logo variations, source files, or a usage guide?',
    ],
  },
  {
    triggerPattern: /\b(?:logo\s+and\s+branding|brand\s+identity|branding\s+package)\b/i,
    label: 'Branding assets and guidelines',
    dimension: 'Content and content provider',
    priority: 'P2',
    questions: [
      'Do you have existing brand assets or guidelines, and who will provide any new copy or imagery?',
    ],
  },
  {
    triggerPattern: /\b(online\s+shop|e-?commerce|online\s+store|online\s+ordering|sell\s+products|shopping\s+cart|checkout|storefront)\b/i,
    exclusionPattern: /\b(not\s+a\s+shop|not\s+an?\s+online\s+store|no\s+e-?commerce|do\s+not\s+need\s+(?:online\s+)?payment)\b/i,
    label: 'Online shop / ordering detected',
    dimension: 'Features and functionality',
    priority: 'P1',
    questions: [
      'Approximately how many products or menu items will be listed at launch?',
      'Which payment methods or payment gateway (e.g., Stripe, PayPal, cash on pickup) are required?',
      'Do you need shipping/delivery zones, pickup scheduling, or tax calculations?',
      'How should incoming orders be managed and who needs notifications?',
    ],
  },
  {
    triggerPattern: /\b(login|sign\s*in|user\s+accounts?|authentication|signup|sign\s*up|member\s+portal|roles?)\b/i,
    exclusionPattern: /\b(no\s+login|without\s+login|do\s+not\s+need\s+login)\b/i,
    label: 'User authentication / accounts detected',
    dimension: 'Features and functionality',
    priority: 'P1',
    questions: [
      'What distinct user roles or permission levels are required (e.g., admin, customer, staff)?',
      'Which login methods are needed (email/password, Google/social SSO, magic links) and is password recovery required?',
    ],
  },
  {
    triggerPattern: /\b(mobile\s+app(?:lication)?|ios|android|app\s+store|play\s+store|flutter|react\s+native)\b/i,
    exclusionPattern: /\b(do\s+not\s+need\s+a\s+mobile\s+app|don't\s+need\s+a\s+mobile\s+app|no\s+mobile\s+app)\b/i,
    label: 'Mobile application scope detected',
    dimension: 'Technical constraints',
    priority: 'P1',
    questions: [
      'Which target platforms are required at launch: iOS, Android, or both?',
      'What are the core user types and primary workflows inside the application?',
    ],
  },
];

export function evaluateTwelveDimensionGaps(
  originalRequest: string,
  findings: Finding[]
): {
  gaps: GapItem[];
  missingFindings: Finding[];
  conditionalQuestions: Array<{
    dimension: DimensionName;
    priority: Priority;
    question: string;
    context: string;
  }>;
} {
  const gaps: GapItem[] = [];
  const missingFindings: Finding[] = [];

  for (const dimension of DIMENSIONS) {
    const dimFindings = findings.filter((f) => f.dimension === dimension);
    const spec = DIMENSION_SPECS[dimension];

    if (dimFindings.length === 0) {
      // Never mentioned -> Missing (not confirmed, no fabricated quote)
      gaps.push({
        dimension,
        status: 'missing',
        decisionType: 'unresolved',
        whyItMatters: spec.whyItMatters,
        whatNeedsDecision: spec.whatNeedsDecision,
        priority: spec.priority,
      });

      if (dimension !== 'Target audience and project goal') {
        missingFindings.push({
          id: `missing-${dimension.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          dimension,
          status: 'missing',
          decisionType: 'unresolved',
          label: `${dimension} not specified`,
          value: null,
          quote: null,
          reason: `${spec.whyItMatters} This topic was not mentioned in the client request.`,
          priority: spec.priority,
          agreement: null,
          source: 'request',
          suggestedClarification: spec.whatNeedsDecision,
          verification: {
            quoteVerified: false,
            valueVerified: false,
            crossCheckPassed: null,
            demoted: false,
            demotionReasons: [],
          },
        });
      }
      continue;
    }

    // Check if all findings for this dimension are confirmed (including explicit exclusions or client responsibility!)
    const hasConfirmed = dimFindings.some((f) => f.status === 'confirmed');
    const hasUnclear = dimFindings.some((f) => f.status === 'unclear');
    const allExcludedOrHandled = dimFindings.every(
      (f) =>
        f.status === 'confirmed' &&
        (f.decisionType === 'explicitly_excluded' ||
          f.decisionType === 'existing_responsibility')
    );

    if (allExcludedOrHandled) {
      gaps.push({
        dimension,
        status: 'confirmed',
        decisionType: dimFindings[0].decisionType,
        whyItMatters: spec.whyItMatters,
        whatNeedsDecision:
          dimFindings[0].decisionType === 'explicitly_excluded'
            ? 'Explicitly excluded by client — confirm no hidden dependencies exist.'
            : 'Client indicated existing ownership — confirm handoff details.',
        priority: 'P3',
      });
    } else if (hasUnclear || !hasConfirmed) {
      gaps.push({
        dimension,
        status: 'unclear',
        decisionType: 'unresolved',
        whyItMatters: spec.whyItMatters,
        whatNeedsDecision: spec.whatNeedsDecision,
        priority: spec.priority,
      });
    } else {
      gaps.push({
        dimension,
        status: 'confirmed',
        decisionType: dimFindings[0].decisionType,
        whyItMatters: spec.whyItMatters,
        whatNeedsDecision: 'Confirmed from client evidence.',
        priority: spec.priority,
      });
    }
  }

  // Conditional gap checks
  const conditionalQuestions: Array<{
    dimension: DimensionName;
    priority: Priority;
    question: string;
    context: string;
  }> = [];

  for (const check of CONDITIONAL_CHECKS) {
    if (!check.triggerPattern.test(originalRequest)) continue;
    if (check.exclusionPattern && check.exclusionPattern.test(originalRequest)) continue;

    for (const q of check.questions) {
      // Avoid adding if already clearly answered in confirmed findings for that dimension
      const keywords = q
        .toLowerCase()
        .split(/\W+/)
        .filter(
          (w) =>
            w.length > 4 &&
            ![
              'which',
              'should',
              'include',
              'items',
              'project',
              'branding',
              'package',
              'initial',
              'specific',
              'required',
              'listed',
            ].includes(w)
        );
      const alreadyConfirmed = findings.some(
        (f) =>
          f.status === 'confirmed' &&
          f.value &&
          keywords.filter((kw) => f.value!.toLowerCase().includes(kw)).length >= 2
      );
      if (!alreadyConfirmed) {
        conditionalQuestions.push({
          dimension: check.dimension,
          priority: check.priority,
          question: q,
          context: check.label,
        });
      }
    }
  }

  // Project context/objective and target audience are independent facts in this dimension.
  const targetGap = gaps.find(
    (gap) => gap.dimension === 'Target audience and project goal'
  );
  const explicitAudience =
    /\b(?:target|intended)\s+audience\b/i.test(originalRequest) ||
    /\b(?:designed|built|aimed)\s+for\s+(?:[\w-]+\s+){0,3}(?:customers?|users?|clients?|consumers?|shoppers?|patients?|students?|parents?|teachers?|developers?|employees?|families|retailers|wholesale\s+buyers|small\s+business(?:es)?|enterprise\s+customers?|b2b\s+customers?|b2c\s+customers?)\b/i.test(
      originalRequest
    ) ||
    /\bfor\s+(?:customers?|users?|clients?|consumers?|shoppers?|patients?|students?|parents?|teachers?|developers?|employees?|families|retailers|wholesale\s+buyers|small\s+business(?:es)?|enterprise\s+customers?|b2b\s+customers?|b2c\s+customers?)\b/i.test(
      originalRequest
    );

  if (targetGap && !explicitAudience) {
    targetGap.status = 'missing';
    targetGap.decisionType = 'unresolved';
    targetGap.whatNeedsDecision =
      'Describe the primary target audience separately from the project objective and client business context.';
    targetGap.priority = 'P2';
    missingFindings.push({
      id: 'missing-target-audience',
      dimension: 'Target audience and project goal',
      status: 'missing',
      decisionType: 'unresolved',
      label: 'Target audience not specified',
      value: null,
      quote: null,
      reason:
        'The request may state a project objective or client business context, but no intended users or customer group was identified.',
      priority: 'P2',
      agreement: null,
      source: 'request',
      suggestedClarification:
        'Who is the primary target audience or customer segment for this project?',
      verification: {
        quoteVerified: false,
        valueVerified: false,
        crossCheckPassed: null,
        demoted: false,
        demotionReasons: [],
      },
    });
  }

  return { gaps, missingFindings, conditionalQuestions };
}

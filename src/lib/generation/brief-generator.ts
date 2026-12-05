import type {
  DimensionName,
  Finding,
  GapItem,
  ProjectBriefData,
} from '@/lib/validation/schemas';

function formatDimensionSummary(
  dimension: DimensionName,
  findings: Finding[],
  fallbackText: string = 'To be confirmed.'
): string {
  const dimFindings = findings.filter((f) => f.dimension === dimension);
  const confirmed = dimFindings.filter(
    (f) => f.status === 'confirmed' && f.decisionType === 'required' && f.value
  );
  const excluded = dimFindings.filter(
    (f) => f.status === 'confirmed' && f.decisionType === 'explicitly_excluded'
  );
  const existing = dimFindings.filter(
    (f) => f.status === 'confirmed' && f.decisionType === 'existing_responsibility'
  );
  const unclear = dimFindings.filter((f) => f.status === 'unclear');

  const parts: string[] = [];

  if (confirmed.length > 0) {
    parts.push(confirmed.map((f) => f.value!).join('; '));
  }
  if (excluded.length > 0) {
    parts.push(
      excluded
        .map(
          (f) =>
            `Explicitly out of scope: ${f.value ?? f.label}${f.quote ? ` (client wrote "${f.quote.text}")` : ''}`
        )
        .join('; ')
    );
  }
  if (existing.length > 0) {
    parts.push(
      existing
        .map(
          (f) =>
            `Client responsibility: ${f.value ?? f.label}${f.quote ? ` (client wrote "${f.quote.text}")` : ''}`
        )
        .join('; ')
    );
  }
  if (unclear.length > 0) {
    parts.push(
      unclear
        .map((f) =>
          f.quote?.text
            ? `To be confirmed (client wrote "${f.quote.text}")`
            : 'To be confirmed'
        )
        .join('; ')
    );
  }

  return parts.length > 0 ? parts.join(' | ') : fallbackText;
}

export function generateProjectBrief(params: {
  originalRequest: string;
  findings: Finding[];
  gaps: GapItem[];
  projectTitleCandidate?: string | null;
}): ProjectBriefData {
  const { findings, gaps, projectTitleCandidate } = params;

  const confirmedDeliverablesFindings = findings.filter(
    (f) =>
      f.dimension === 'Deliverables' &&
      f.status === 'confirmed' &&
      f.decisionType === 'required' &&
      f.value
  );

  let projectTitle = 'Project Brief — Title to be confirmed';
  let projectTitleEvidence: string | null = null;

  if (
    projectTitleCandidate &&
    confirmedDeliverablesFindings.some((f) =>
      f.quote?.text.toLowerCase().includes(projectTitleCandidate.toLowerCase())
    )
  ) {
    projectTitle = `${projectTitleCandidate} — Verified Project Brief`;
    projectTitleEvidence = projectTitleCandidate;
  } else if (confirmedDeliverablesFindings.length > 0) {
    const primary = confirmedDeliverablesFindings[0];
    projectTitle = `${primary.value} — Verified Project Brief`;
    projectTitleEvidence = primary.quote?.text ?? null;
  }

  const confirmedDeliverables = confirmedDeliverablesFindings.map(
    (f) => `${f.value}${f.quote ? ` (evidence: "${f.quote.text}")` : ''}`
  );

  const explicitlyExcluded = findings
    .filter(
      (f) =>
        f.status === 'confirmed' && f.decisionType === 'explicitly_excluded'
    )
    .map(
      (f) =>
        `${f.value ?? f.label}${f.quote ? ` — explicitly excluded (client wrote "${f.quote.text}")` : ''}`
    );

  const existingClientResponsibilities = findings
    .filter(
      (f) =>
        f.status === 'confirmed' && f.decisionType === 'existing_responsibility'
    )
    .map(
      (f) =>
        `${f.value ?? f.label}${f.quote ? ` — client responsibility (client wrote "${f.quote.text}")` : ''}`
    );

  const confirmedFeatures = findings
    .filter(
      (f) =>
        (f.dimension === 'Features and functionality' ||
          f.dimension === 'Pages or components') &&
        f.status === 'confirmed' &&
        f.decisionType === 'required' &&
        f.value
    )
    .map((f) => `${f.value}${f.quote ? ` (evidence: "${f.quote.text}")` : ''}`);

  const projectDimension = 'Target audience and project goal';
  const objectiveSummary = formatDimensionSummary(
    projectDimension,
    findings.filter((f) => /project goal|objective/i.test(f.label)),
    'To be confirmed.'
  );
  const businessContextSummary = formatDimensionSummary(
    projectDimension,
    findings.filter((f) => /business context|studio context/i.test(f.label)),
    'To be confirmed.'
  );
  const audienceSummary = formatDimensionSummary(
    projectDimension,
    findings.filter((f) => /target audience/i.test(f.label)),
    'To be confirmed.'
  );
    const projectObjective =
      objectiveSummary !== 'To be confirmed.'
        ? objectiveSummary
        : confirmedDeliverablesFindings.some((f) =>
              /\b(?:logo|branding|brand identity)\b/i.test(f.value ?? '')
            )
          ? businessContextSummary !== 'To be confirmed.'
            ? `Branding for a ${businessContextSummary.toLowerCase()}`
            : 'Brand identity development'
          : objectiveSummary;

  const overview =
    confirmedDeliverables.length > 0
        ? `Confirmed scope covers: ${confirmedDeliverablesFindings.map((f) => f.value).join(', ')}. Project objective: ${projectObjective} Client/business context: ${businessContextSummary} Target audience: ${audienceSummary}`
        : `Core project deliverables are not yet sufficiently confirmed. Project objective: ${projectObjective} Client/business context: ${businessContextSummary} Target audience: ${audienceSummary} Review unresolved decisions below before starting.`;

  const unresolvedDecisions: string[] = [];
  for (const f of findings) {
    if (f.status === 'unclear') {
      unresolvedDecisions.push(
        `${f.dimension}: To be confirmed${f.quote ? ` (client wrote "${f.quote.text}")` : ''}.`
      );
    }
  }
  for (const gap of gaps) {
    if (gap.status === 'missing') {
      unresolvedDecisions.push(`${gap.dimension}: To be confirmed (not mentioned).`);
    }
  }

  return {
    projectTitle,
    projectTitleEvidence,
    overview,
    confirmedDeliverables,
    explicitlyExcluded,
    existingClientResponsibilities,
    confirmedFeatures,
    confirmedContentDetails: formatDimensionSummary(
      'Content and content provider',
      findings
    ),
    confirmedTimeline: formatDimensionSummary('Timeline and deadlines', findings),
    confirmedBudget: formatDimensionSummary('Budget', findings),
    confirmedTechnicalRequirements: [
      formatDimensionSummary('Technical constraints', findings),
      `Design: ${formatDimensionSummary('Design and visual direction', findings)}`,
      `Hosting & deployment: ${formatDimensionSummary('Hosting, deployment and maintenance', findings)}`,
    ].join(' | '),
    unresolvedDecisions,
    assumptionsPolicy:
      'None accepted — only verified client statements are treated as confirmed facts.',
  };
}

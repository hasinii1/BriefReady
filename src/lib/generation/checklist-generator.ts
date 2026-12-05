import type {
  ChecklistItem,
  ClientQuestion,
  Finding,
} from '@/lib/validation/schemas';

export function generateDeliverablesChecklist(
  findings: Finding[],
  questions: ClientQuestion[]
): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const seen = new Set<string>();

  // A. Confirmed deliverables / features / pages (never unclear/missing)
  const confirmedScope = findings.filter(
    (f) =>
      f.status === 'confirmed' &&
      f.decisionType === 'required' &&
      (f.dimension === 'Deliverables' ||
        f.dimension === 'Pages or components' ||
        f.dimension === 'Features and functionality' ||
        f.dimension === 'Technical constraints') &&
      f.value
  );

  for (const f of confirmedScope) {
    const text = `${f.dimension}: ${f.value}`;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      id: `chk-confirmed-${items.length + 1}`,
      text,
      category: 'confirmed',
      dimension: f.dimension,
      evidenceQuote: f.quote?.text ?? null,
      completed: false,
      userEdited: false,
    });
  }

  // B. Blocked until client answers (P1 & key unclear scope items)
  const blockingQuestions = questions.filter((q) => q.priority === 'P1');
  for (const q of blockingQuestions) {
    const text = `Resolve ${q.dimension}: ${q.question}`;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      id: `chk-blocked-${items.length + 1}`,
      text,
      category: 'blocked',
      dimension: q.dimension,
      evidenceQuote: q.relatedEvidence,
      completed: false,
      userEdited: false,
    });
  }

  return items;
}

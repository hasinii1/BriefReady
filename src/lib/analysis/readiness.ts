import type { ClientQuestion, ReadinessInfo } from '@/lib/validation/schemas';

/**
 * Computes blocker-based readiness (no arbitrary percentage scores).
 */
export function calculateReadiness(questions: ClientQuestion[]): ReadinessInfo {
  const p1Count = questions.filter((q) => q.priority === 'P1').length;
  const p2Count = questions.filter((q) => q.priority === 'P2').length;
  const p3Count = questions.filter((q) => q.priority === 'P3').length;

  if (p1Count >= 2) {
    return {
      status: 'not_ready',
      priority1Blockers: p1Count,
      priority2Count: p2Count,
      priority3Count: p3Count,
      headline: `${p1Count} Priority 1 blockers open — Not ready to start.`,
      explanation:
        'Readiness is determined by unanswered Priority 1 decisions required before scope, schedule, or estimates can be locked—not a guarantee of project success.',
    };
  }

  if (p1Count === 1) {
    return {
      status: 'clarification_required',
      priority1Blockers: 1,
      priority2Count: p2Count,
      priority3Count: p3Count,
      headline: '1 Priority 1 blocker open — Client clarification required.',
      explanation:
        'One critical Priority 1 question must be confirmed by the client before work begins. Readiness reflects open blockers, not a guarantee of project success.',
    };
  }

  return {
    status: 'ready_based_on_confirmed',
    priority1Blockers: 0,
    priority2Count: p2Count,
    priority3Count: p3Count,
    headline: '0 Priority 1 blockers open — Ready to begin based on confirmed requirements.',
    explanation:
      'No Priority 1 blockers remain open. Remaining Priority 2/3 items can be refined during kickoff. Readiness reflects open blockers only.',
  };
}

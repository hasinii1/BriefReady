import type { DimensionName } from '@/lib/validation/schemas';

export interface VagueTermMatch {
  phrase: string;
  start: number;
  end: number;
  dimension: DimensionName;
  whyAmbiguous: string;
  targetedQuestion: string;
}

interface VagueRule {
  term: string;
  pattern: RegExp;
  dimension: DimensionName;
  whyAmbiguous: string;
  targetedQuestion: string;
}

const VAGUE_RULES: VagueRule[] = [
  {
    term: 'modern',
    pattern: /\bmodern(?:\s+logo)?\b/gi,
    dimension: 'Design and visual direction',
    whyAmbiguous: '"modern" is subjective and does not specify colors, layout, typography, or visual references.',
    targetedQuestion: 'Could you share two or three reference websites showing the visual style you prefer?',
  },
  {
    term: 'simple',
    pattern: /\bsimple\b/gi,
    dimension: 'Features and functionality',
    whyAmbiguous: '"simple" does not define exact page count, feature scope, or visual minimalism.',
    targetedQuestion: 'Which exact pages and core actions must be included so we keep the scope focused?',
  },
  {
    term: 'attractive',
    pattern: /\battractive\b/gi,
    dimension: 'Design and visual direction',
    whyAmbiguous: '"attractive" is subjective and gives no concrete aesthetic criteria.',
    targetedQuestion: 'What brand colors, typography, or example designs best reflect the look you want?',
  },
  {
    term: 'professional',
    pattern: /\bprofessional\b/gi,
    dimension: 'Design and visual direction',
    whyAmbiguous: '"professional" varies widely across industries and does not define visual or tone standards.',
    targetedQuestion: 'Who is your target audience and which competitor or reference sites feel right for your brand?',
  },
  {
    term: 'quickly',
    pattern: /\bquickly\b/gi,
    dimension: 'Timeline and deadlines',
    whyAmbiguous: '"quickly" does not provide a target launch date or milestone schedule.',
    targetedQuestion: 'What is the latest acceptable launch date for this project?',
  },
  {
    term: 'ASAP',
    pattern: /\basap\b/gi,
    dimension: 'Timeline and deadlines',
    whyAmbiguous: '"ASAP" indicates urgency without specifying an actual deadline or constraint.',
    targetedQuestion: 'Is there a hard launch date or event driving the timeline, and when do you need delivery?',
  },
  {
    term: 'soon',
    pattern: /\bsoon\b/gi,
    dimension: 'Timeline and deadlines',
    whyAmbiguous: '"soon" is an unquantified timeframe.',
    targetedQuestion: 'Which calendar date or week are you aiming to go live?',
  },
  {
    term: 'a few',
    pattern: /\ba few\s+(?:pages?|screens?|sections?|views?)\b/gi,
    dimension: 'Pages or components',
    whyAmbiguous: '"A few" is an imprecise page or screen quantity that cannot be estimated accurately.',
    targetedQuestion: 'How many pages or screens should be included?',
  },
  {
    term: 'a few concepts',
    pattern: /\ba few\s+(?:logo\s+)?concepts?\b/gi,
    dimension: 'Deliverables',
    whyAmbiguous: '"A few" does not specify the exact number of initial design concepts.',
    targetedQuestion: 'How many initial logo concepts would you like to receive?',
  },
  {
    term: 'similar to',
    pattern: /\bsimilar to\s+[\w][\w.-]*/gi,
    dimension: 'Design and visual direction',
    whyAmbiguous: 'A brand reference does not specify which visual qualities should guide the design.',
    targetedQuestion: 'Which aspects of the reference brand do you like, without treating it as an exact-copy requirement?',
  },
  {
    term: 'user-friendly',
    pattern: /\buser[- ]friendly\b/gi,
    dimension: 'Target audience and project goal',
    whyAmbiguous: '"user-friendly" does not identify user workflows or accessibility requirements.',
    targetedQuestion: 'Which key user tasks must be easiest to complete, and who are your primary users?',
  },
  {
    term: 'affordable',
    pattern: /\baffordable\b/gi,
    dimension: 'Budget',
    whyAmbiguous: '"affordable" is subjective and gives no numeric budget range.',
    targetedQuestion: 'What budget range should we plan within for this project?',
  },
  {
    term: 'high quality',
    pattern: /\bhigh[- ]quality\b/gi,
    dimension: 'Approval process and definition of done',
    whyAmbiguous: '"high quality" does not establish objective acceptance criteria or QA standards.',
    targetedQuestion: 'What acceptance criteria or review checks must be met before final sign-off?',
  },
  {
    term: 'clean',
    pattern: /\bclean(?:\s+and\s+memorable)?\b/gi,
    dimension: 'Design and visual direction',
    whyAmbiguous: '"clean" is a subjective design adjective without visual examples.',
    targetedQuestion: 'Could you share 1–2 examples of clean layouts you like?',
  },
  {
    term: 'fast',
    pattern: /\bfast\b/gi,
    dimension: 'Timeline and deadlines',
    whyAmbiguous: '"fast" can refer either to delivery speed or runtime performance without concrete targets.',
    targetedQuestion: 'Are you referring to a quick delivery timeline, page load performance, or both—and what is your target?',
  },
  {
    term: 'scalable',
    pattern: /\bscalable\b/gi,
    dimension: 'Technical constraints',
    whyAmbiguous: '"scalable" does not specify expected traffic, data volume, or growth targets.',
    targetedQuestion: 'What expected user volume or traffic peaks should the architecture support at launch?',
  },
];

export function detectVagueLanguage(requestText: string): VagueTermMatch[] {
  const matches: VagueTermMatch[] = [];
  const seenKeys = new Set<string>();

  for (const rule of VAGUE_RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(requestText)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const key = `${rule.term.toLowerCase()}@${start}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      matches.push({
        phrase: requestText.slice(start, end),
        start,
        end,
        dimension: rule.dimension,
        whyAmbiguous: rule.whyAmbiguous,
        targetedQuestion: rule.targetedQuestion,
      });
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

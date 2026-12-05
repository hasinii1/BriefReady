import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  Quote,
  ListChecks,
  MessageSquare,
  GitCompare,
  FileDown,
  Lock,
  Sparkles,
  FileWarning,
  Layers,
  Clock,
  DollarSign,
  Sliders,
  Globe,
  Smartphone,
  Palette,
  Layout,
  Video,
  PenTool,
  Code2,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { InteractiveDemo } from '@/components/landing/interactive-demo';

const PROBLEMS = [
  {
    icon: FileWarning,
    title: 'Vague client requirements',
    desc: 'Messages like "modern website" or "simple app" leave critical architecture and design choices unspoken.',
  },
  {
    icon: HelpCircle,
    title: 'Missing project details',
    desc: 'Hosting, content ownership, approvals, and edge-case workflows often go unmentioned until mid-build.',
  },
  {
    icon: GitCompare,
    title: 'Different expectations',
    desc: 'Developers assume five pages and basic templates while clients imagine custom dashboards and ordering.',
  },
  {
    icon: Layers,
    title: 'Unexpected revisions',
    desc: 'Unverified assumptions turn into unpaid scope creep, missed launch windows, and client disputes.',
  },
  {
    icon: Clock,
    title: 'Unclear deadlines & budgets',
    desc: '"Quickly" and "affordable" prevent accurate planning and cause friction once estimates are shared.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Paste the client’s request',
    desc: 'Drop in an email, WhatsApp note, or chat message without cleaning it up first.',
  },
  {
    step: '02',
    title: 'AI analyses the request',
    desc: 'Gemini + LangChain extract candidate statements and flag ambiguities across project dimensions.',
  },
  {
    step: '03',
    title: 'Verification engine checks evidence',
    desc: 'Deterministic TypeScript verifies exact substrings, numbers, dates, hedging, and run agreement.',
  },
  {
    step: '04',
    title: 'Review & edit the generated brief',
    desc: 'Inspect quote highlights, add client replies, and refine brief text without altering evidence.',
  },
  {
    step: '05',
    title: 'Copy or export the final outputs',
    desc: 'Download Markdown or print-ready PDF briefs and send prioritised client clarification questions.',
  },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Evidence-backed requirement extraction',
    desc: 'Every confirmed item must trace directly back to the client’s exact words.',
  },
  {
    icon: Layers,
    title: 'Three-state classification',
    desc: 'Separates Confirmed facts from Unclear phrasing and Missing project dimensions.',
  },
  {
    icon: Quote,
    title: 'Exact quote verification',
    desc: 'TypeScript verifies character-level substrings and maps offsets back to the original message.',
  },
  {
    icon: HelpCircle,
    title: 'Missing requirement detection',
    desc: 'Enforces a deterministic 12-dimension gap check plus conditional shop/auth/app checks.',
  },
  {
    icon: Sliders,
    title: 'Vague-language translation',
    desc: 'Flags terms like "modern", "quickly", and "affordable" and converts them into targeted questions.',
  },
  {
    icon: CheckCircle2,
    title: 'Editable project briefs',
    desc: 'Refine presentation copy inline while keeping verified evidence strictly separated.',
  },
  {
    icon: ListChecks,
    title: 'Automatic deliverables checklist',
    desc: 'Splits confirmed deliverables from items blocked until the client answers Priority 1 questions.',
  },
  {
    icon: MessageSquare,
    title: 'Prioritised client questions',
    desc: 'Ranks P1 blockers, P2 scope/schedule decisions, and P3 preferences into a send-ready message.',
  },
  {
    icon: GitCompare,
    title: 'Conflict detection',
    desc: 'Surfaces contradictory dates, budgets, or scope claims side-by-side and prevents premature confirmation.',
  },
  {
    icon: DollarSign,
    title: 'Project readiness assessment',
    desc: 'Blocker-based readiness tells you honestly whether Priority 1 blockers remain open.',
  },
  {
    icon: FileDown,
    title: 'Markdown & PDF export',
    desc: 'Export clean, print-ready briefs and checklists with explicit disclaimers and quote references.',
  },
  {
    icon: Lock,
    title: 'Privacy-conscious processing',
    desc: 'No server-side request history or database tracking; drafts stay in your browser localStorage.',
  },
];

const USE_CASES = [
  { icon: Globe, title: 'Website development' },
  { icon: Smartphone, title: 'Mobile application development' },
  { icon: Palette, title: 'Logo and branding' },
  { icon: Layout, title: 'UI/UX design' },
  { icon: Video, title: 'Video production' },
  { icon: PenTool, title: 'Content writing' },
  { icon: Code2, title: 'Software development' },
];

const FAQS = [
  {
    q: '1. What is BriefReady?',
    a: 'BriefReady is an AI-powered requirement verification platform that turns vague client messages into evidence-backed project briefs, deliverables checklists, and prioritised client questions.',
  },
  {
    q: '2. How does requirement verification work?',
    a: 'Google Gemini proposes structured findings through LangChain.js, and then deterministic TypeScript code verifies exact substrings in the original message, checks every number and date against its quote, rejects hedged phrases from confirmation, and enforces a 12-dimension gap check.',
  },
  {
    q: '3. Can AI invent project requirements?',
    a: 'No. If the AI proposes a requirement or number that is not explicitly supported by an exact verified quote, the verification engine demotes it out of Confirmed so assumptions never appear as established client facts.',
  },
  {
    q: '4. What is the difference between Unclear and Missing?',
    a: 'Unclear means the client mentioned a topic using vague, hedged, or conflicting language (such as "modern" or "around $1,500"). Missing means the topic was never mentioned at all in the request.',
  },
  {
    q: '5. Can I edit the generated brief?',
    a: 'Yes. All brief fields, checklist items, and client questions are editable in Panel C. User edits are clearly tagged as presentation edits and never alter the original verified client quotes.',
  },
  {
    q: '6. Can I export the results?',
    a: 'Yes. You can copy individual sections, copy a ready-to-send client message, download a complete Markdown (.md) file, or export a print-friendly PDF brief.',
  },
  {
    q: '7. Is my client request stored?',
    a: 'No server-side history or database is maintained for client requests. Requests are processed statelessly to generate your review, and optional drafts are stored only in your browser’s localStorage.',
  },
  {
    q: '8. What happens if the AI service is unavailable?',
    a: 'If the Gemini API key is unconfigured, times out, or hits quota limits, BriefReady transparently warns you and activates its deterministic rule-based fallback analyzer—and never pretends fallback mode is equivalent to full AI verification.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#14213D]">
      <Navbar />

      <main className="flex-1">
        {/* SECTION 2 — Hero */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-xs font-semibold text-[#0D9488]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>AI proposes. Code verifies. The user decides.</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#0B1733] leading-[1.15]">
                Turn vague requests into crystal-clear project briefs.
              </h1>

              <p className="text-base sm:text-lg text-[#64748B] leading-relaxed max-w-xl">
                Stop guessing what your clients mean. BriefReady identifies confirmed requirements, exposes missing details and generates the right questions before your project begins.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0B7C72] text-white text-sm font-semibold px-6 py-3.5 shadow-sm transition-colors"
                >
                  <span>Analyse a Request</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1733] text-sm font-semibold px-6 py-3.5 transition-colors"
                >
                  See How It Works
                </a>
              </div>
            </div>

            {/* Hero Right Product Preview Mockup (Illustrative Example) */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-[#F7F9FC] shadow-lg overflow-hidden">
                <div className="px-5 py-3 bg-[#0B1733] text-white flex items-center justify-between text-xs">
                  <span className="font-semibold">Illustrative Verification Preview</span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">
                    Example Output
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <div className="rounded-xl bg-white border border-slate-200 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                      Client Request
                    </div>
                    <p className="text-sm font-medium text-[#0B1733]">
                      &ldquo;Build a <span className="evidence-unclear">modern</span>{' '}
                      <span className="evidence-confirmed">website</span>{' '}
                      <span className="evidence-unclear">quickly</span>.&rdquo;
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-xl bg-white border border-[#A7F3D0] p-3 space-y-1">
                      <div className="font-bold text-[#138A62] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        CONFIRMED
                      </div>
                      <p className="font-medium text-[#14213D]">Deliverable — Website</p>
                    </div>

                    <div className="rounded-xl bg-white border border-[#FDE68A] p-3 space-y-1">
                      <div className="font-bold text-[#B45309] flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        UNCLEAR
                      </div>
                      <p className="text-[#14213D]">Style — &ldquo;modern&rdquo;</p>
                      <p className="text-[#14213D]">Deadline — &ldquo;quickly&rdquo;</p>
                    </div>

                    <div className="rounded-xl bg-white border border-[#FECACA] p-3 space-y-1">
                      <div className="font-bold text-[#DC3545] flex items-center gap-1">
                        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        MISSING
                      </div>
                      <p className="text-[#14213D]">Pages, features, budget and hosting</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center bg-white rounded-xl border border-slate-200 p-3">
                    <div>
                      <div className="text-sm font-bold text-[#138A62]">1 verified quote</div>
                      <div className="text-[11px] text-[#64748B]">Exact match</div>
                    </div>
                    <div className="border-x border-slate-200">
                      <div className="text-sm font-bold text-[#0B1733]">5 questions ready</div>
                      <div className="text-[11px] text-[#64748B]">Prioritised</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#DC3545]">3 blockers open</div>
                      <div className="text-[11px] text-[#64748B]">Clarify first</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3 — Problem Statement */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1733] tracking-tight">
              Most project failures start before development.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B]">
              When ambiguous client messages are treated as concrete specs, scope creep and unpaid revisions follow.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {PROBLEMS.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2.5"
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0B1733] flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0B1733]">{p.title}</h3>
                  <p className="text-xs text-[#64748B] leading-relaxed">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 4 — Solution */}
        <section className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1733] tracking-tight">
                Meet BriefReady: Your requirement verification assistant.
              </h2>
              <p className="text-sm sm:text-base text-[#64748B]">
                Three explicit verification states make sure neither AI nor your team confuses an assumption with a client commitment.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-6 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#138A62]">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  CONFIRMED
                </div>
                <h3 className="text-base font-bold text-[#0B1733]">
                  Directly supported by the client’s words
                </h3>
                <p className="text-sm text-[#14213D] leading-relaxed">
                  Every confirmed requirement carries a character-verified quote from the original message—never invented details.
                </p>
              </div>

              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-6 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  UNCLEAR
                </div>
                <h3 className="text-base font-bold text-[#0B1733]">
                  Mentioned, but not sufficiently specific
                </h3>
                <p className="text-sm text-[#14213D] leading-relaxed">
                  Subjective adjectives, hedged budgets (&ldquo;around $1,500&rdquo;), and conflicting statements stay flagged for confirmation.
                </p>
              </div>

              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/70 p-6 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#DC3545]">
                  <HelpCircle className="w-4 h-4" aria-hidden="true" />
                  MISSING
                </div>
                <h3 className="text-base font-bold text-[#0B1733]">
                  Never mentioned in the request
                </h3>
                <p className="text-sm text-[#14213D] leading-relaxed">
                  Our deterministic 12-dimension checklist surfaces silent gaps—such as hosting, content ownership, and sign-off rules.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5 — How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1733] tracking-tight">
              Five transparent steps from message to verified brief
            </h2>
            <p className="text-sm sm:text-base text-[#64748B]">
              AI proposes candidates, TypeScript code verifies every quote and constraint, and you stay in control.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="relative bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2"
              >
                <div className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0B1733] text-[#14B8A6] text-xs font-bold">
                  {item.step}
                </div>
                <h3 className="text-sm font-bold text-[#0B1733]">{item.title}</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 6 — Key Features */}
        <section id="features" className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1733] tracking-tight">
                Built for accuracy, auditability, and client clarity
              </h2>
              <p className="text-sm sm:text-base text-[#64748B]">
                Every capability shown here runs inside the BriefReady workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-slate-200 bg-[#F7F9FC] p-5 space-y-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#0D9488] flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-bold text-[#0B1733]">{feat.title}</h3>
                    <p className="text-xs text-[#64748B] leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 7 — Interactive Product Demonstration */}
        <section id="demo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Interactive Product Demonstration
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1733] tracking-tight">
              Test the verification engine right here
            </h2>
            <p className="text-sm sm:text-base text-[#64748B]">
              Click an example or paste your own request—this sandbox uses the live BriefReady API pipeline.
            </p>
          </div>

          <InteractiveDemo />
        </section>

        {/* SECTION 8 — Differentiation */}
        <section className="bg-[#0B1733] text-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Not another AI writer. A verification-first AI product.
              </h2>
              <p className="text-sm sm:text-base text-slate-300">
                An unverifiable claim cannot become a confirmed requirement.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-xl bg-white/5 border border-white/10 p-6 space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                  Typical AI Brief Writer
                </h3>
                <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                  <li>Generates polished summaries from thin inputs.</li>
                  <li>Silently introduces default page counts and features.</li>
                  <li>Trusts raw LLM output without quote checks.</li>
                  <li>Produces generic clarification questions.</li>
                </ul>
              </div>

              <div className="rounded-xl bg-[#0D9488]/15 border border-[#14B8A6]/40 p-6 space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#14B8A6]">
                  BriefReady Verification Platform
                </h3>
                <ul className="space-y-2 text-sm text-white list-disc pl-5">
                  <li>Extracts only client-stated requirements.</li>
                  <li>Verifies exact substring quotes and concrete values in code.</li>
                  <li>Demotes unsupported or inconsistent AI claims automatically.</li>
                  <li>Distinguishes Unclear phrasing from Missing dimensions.</li>
                  <li>Generates prioritised, evidence-linked client questions.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 9 — Use Cases */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1733] tracking-tight">
              Built for agencies, freelancers, and product teams
            </h2>
            <p className="text-sm sm:text-base text-[#64748B]">
              Verify client requests across web, mobile, creative, and custom software engagements.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {USE_CASES.map((uc) => {
              const Icon = uc.icon;
              return (
                <div
                  key={uc.title}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col items-center text-center gap-2 shadow-sm"
                >
                  <div className="w-9 h-9 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-semibold text-[#0B1733]">{uc.title}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 10 — FAQ */}
        <section className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1733] tracking-tight text-center">
              Frequently Asked Questions
            </h2>

            <div className="space-y-4">
              {FAQS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-xl border border-slate-200 bg-[#F7F9FC] p-5 space-y-1.5"
                >
                  <h3 className="text-sm font-bold text-[#0B1733]">{item.q}</h3>
                  <p className="text-sm text-[#64748B] leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 11 — Final CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="rounded-2xl bg-[#0B1733] text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Start your next project with clarity.
              </h2>
              <p className="text-sm sm:text-base text-slate-300">
                Stop guessing. Start with verified requirements.
              </p>
            </div>
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#14B8A6] text-white text-sm font-semibold px-6 py-3.5 shadow-sm transition-colors shrink-0"
            >
              <span>Build a Better Brief</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

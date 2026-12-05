import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Cpu,
  Code2,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { DIMENSIONS } from '@/lib/validation/schemas';

export const metadata = {
  title: 'How BriefReady Works — Verification Pipeline',
  description:
    'Learn how BriefReady combines Google Gemini extraction via LangChain.js with deterministic TypeScript quote, value, consistency, and gap verification.',
};

const PIPELINE_STEPS = [
  {
    title: '1. Input Guard & Prompt Isolation',
    actor: 'Code',
    desc: 'Validates message length (5–12,000 chars), strips unsafe control bytes, flags prompt-injection strings, and wraps untrusted client messages inside explicit data delimiters.',
  },
  {
    title: '2. Structured AI Extraction',
    actor: 'AI (Gemini + LangChain)',
    desc: 'Runs Flash-class Gemini extraction with strict JSON schema output. Instructed never to assume page counts, budgets, timelines, or technologies.',
  },
  {
    title: '3. Three-Run Consistency Voting',
    actor: 'Code',
    desc: 'Compares findings across multiple controlled extraction runs. Any confirmed item where runs disagree on value or evidence is conservatively demoted to Unclear.',
  },
  {
    title: '4. Deterministic Quote Verification',
    actor: 'Code',
    desc: 'Verifies that every proposed quote exists verbatim (with harmless whitespace/quote normalization) in the original text and records exact character offsets.',
  },
  {
    title: '5. Concrete Value & Hedging Verification',
    actor: 'Code',
    desc: 'Checks that every number, currency amount, and date in a confirmed value appears in its quote, and demotes hedged phrases ("around", "maybe", "ASAP", "modern").',
  },
  {
    title: '6. Independent Cross-Check Audit',
    actor: 'AI + Code',
    desc: 'Asks the model whether the quote alone proves the proposed value without outside assumptions. If rejected, the item is demoted.',
  },
  {
    title: '7. Fixed 12-Dimension Gap & Conflict Check',
    actor: 'Code',
    desc: 'Evaluates all 12 core project dimensions, distinguishes explicit exclusions from missing gaps, detects contradictions, and generates prioritised P1/P2/P3 questions.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#14213D]">
      <Navbar />

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0D9488]">
            <ShieldCheck className="w-4 h-4" />
            Architecture & Verification
          </div>
          <h1 className="text-3xl font-bold text-[#0B1733] tracking-tight">
            How BriefReady Verifies Every Requirement
          </h1>
          <p className="text-base text-[#64748B] max-w-3xl leading-relaxed">
            BriefReady follows one strict architectural boundary: <strong>AI proposes, deterministic code verifies, and the user decides.</strong> The model never gets the final word on whether a requirement is confirmed.
          </p>
        </div>

        {/* Status Hierarchy */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold text-[#0B1733]">
            One-Way Verification Hierarchy
          </h2>
          <p className="text-sm text-[#64748B]">
            The verification engine can move a finding down from <strong>CONFIRMED</strong> to <strong>UNCLEAR</strong> or <strong>MISSING</strong>—never upward.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] text-[#138A62] border border-[#A7F3D0]">
              <CheckCircle2 className="w-4 h-4" />
              CONFIRMED
            </span>
            <span className="text-slate-400">→ demotes to →</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
              <AlertTriangle className="w-4 h-4" />
              UNCLEAR
            </span>
            <span className="text-slate-400">→ or unmentioned →</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF2F2] text-[#DC3545] border border-[#FECACA]">
              <HelpCircle className="w-4 h-4" />
              MISSING
            </span>
          </div>
        </section>

        {/* Pipeline Steps */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#0B1733]">
            7-Stage Processing Pipeline
          </h2>
          <div className="space-y-3">
            {PIPELINE_STEPS.map((s) => (
              <div
                key={s.title}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 shadow-sm"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#0B1733]">{s.title}</h3>
                  <p className="text-sm text-[#64748B] leading-relaxed">{s.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-[#0B1733] shrink-0 self-start">
                  {s.actor === 'Code' ? (
                    <Code2 className="w-3.5 h-3.5 text-[#138A62]" />
                  ) : (
                    <Cpu className="w-3.5 h-3.5 text-[#0D9488]" />
                  )}
                  {s.actor}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 12 Fixed Dimensions */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold text-[#0B1733]">
            Fixed 12-Dimension Gap Check
          </h2>
          <p className="text-sm text-[#64748B]">
            Every client request is evaluated deterministically against all 12 project dimensions so omitted details are never forgotten:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {DIMENSIONS.map((dim, idx) => (
              <div
                key={dim}
                className="rounded-lg bg-[#F7F9FC] border border-slate-200 px-3 py-2.5 font-medium text-[#14213D]"
              >
                {idx + 1}. {dim}
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-center pt-2">
          <Link
            href="/app"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0B7C72] text-white text-sm font-semibold px-6 py-3.5 shadow-sm"
          >
            Open BriefReady Workspace
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}

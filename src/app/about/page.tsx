import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, Users, Target } from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';

export const metadata = {
  title: 'About BriefReady — Cognitive Crew',
  description:
    'BriefReady protects the boundary between what the client said and what the developer assumed.',
};

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#14213D]">
      <Navbar />

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="space-y-3">
          <h1 className="text-3xl font-bold text-[#0B1733] tracking-tight">
            About BriefReady
          </h1>
          <p className="text-lg text-[#64748B] leading-relaxed">
            From a vague client message to a brief you can trust.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0D9488]">
            <ShieldCheck className="w-4 h-4" />
            Our Defining Principle
          </div>
          <blockquote className="text-xl font-bold text-[#0B1733] leading-snug">
            &ldquo;BriefReady doesn&apos;t just generate a brief. It verifies what belongs in one.&rdquo;
          </blockquote>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Most software and design misunderstandings happen before a single line of code or wireframe is created. Clients send short messages like &ldquo;Build a modern website quickly,&rdquo; and teams fill in the blanks with silent assumptions about page count, features, hosting, and timelines.
          </p>
          <p className="text-sm text-[#64748B] leading-relaxed">
            BriefReady protects the boundary between what the client actually said and what the developer assumed—using LLM extraction strictly as a proposal layer and deterministic TypeScript verification as the source of truth.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-2.5 shadow-sm">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#0B1733]">Who It Serves</h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Built for freelancers, web developers, UI/UX designers, small agencies, project managers, students, and non-technical clients who want clear agreements from day one.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-2.5 shadow-sm">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0B1733] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#0B1733]">Team: Cognitive Crew</h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Engineered by Cognitive Crew with Next.js App Router, TypeScript, Tailwind CSS, LangChain.js, Google Gemini, Zod validation, and Vitest verification suites.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <Link
            href="/app"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0B7C72] text-white text-sm font-semibold px-6 py-3.5 shadow-sm"
          >
            Try BriefReady Workspace
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}

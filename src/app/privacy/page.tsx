import React from 'react';
import Link from 'next/link';
import { Shield, Lock, HardDrive, ArrowRight } from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';

export const metadata = {
  title: 'Privacy & Security — BriefReady',
  description:
    'Learn how BriefReady handles client project requests without server-side request persistence, databases, or exposed API keys.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#14213D]">
      <Navbar />

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0D9488]">
            <Shield className="w-4 h-4" />
            Privacy & Security Architecture
          </div>
          <h1 className="text-3xl font-bold text-[#0B1733] tracking-tight">
            Privacy-Conscious Processing
          </h1>
          <p className="text-base text-[#64748B] leading-relaxed">
            Your request is analysed to generate this review. BriefReady does not maintain a server-side history of client requests.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 shadow-sm">
            <Shield className="w-5 h-5 text-[#0D9488]" />
            <h2 className="text-sm font-bold text-[#0B1733]">No Server Persistence</h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              BriefReady has no database and does not store submitted client messages or generated briefs on the server.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 shadow-sm">
            <HardDrive className="w-5 h-5 text-[#0B1733]" />
            <h2 className="text-sm font-bold text-[#0B1733]">Browser-Only Drafts</h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              When you save a draft, it is stored locally inside your own browser&apos;s localStorage and can be cleared anytime.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 shadow-sm">
            <Lock className="w-5 h-5 text-[#138A62]" />
            <h2 className="text-sm font-bold text-[#0B1733]">Untrusted Input Defense</h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              API keys remain strictly server-side, requests are rate-limited and size-bounded, and prompt-injection text is isolated as untrusted data.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 text-sm text-[#64748B] leading-relaxed shadow-sm">
          <h2 className="text-base font-bold text-[#0B1733]">
            AI Processing Notice
          </h2>
          <p>
            When Live AI Mode is active and a server-side <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> is configured, your submitted request text is sent to Google Gemini over HTTPS solely to extract structured candidate requirements and perform cross-checks.
          </p>
          <p>
            If you prefer zero external API calls, enable <strong>Offline deterministic fallback mode</strong> in the workspace or explore the <strong>Cached Judge Demonstration</strong> scenarios.
          </p>
        </div>

        <Link
          href="/app"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0B7C72] text-white text-sm font-semibold px-6 py-3.5 shadow-sm"
        >
          Return to Workspace
          <ArrowRight className="w-4 h-4" />
        </Link>
      </main>

      <Footer />
    </div>
  );
}

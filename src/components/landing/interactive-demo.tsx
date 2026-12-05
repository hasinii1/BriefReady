'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import type { ReviewResponse } from '@/lib/validation/schemas';
import { SAMPLE_REQUESTS } from '@/lib/demo/examples';

export function InteractiveDemo() {
  const [inputText, setInputText] = useState(SAMPLE_REQUESTS[0].requestText);
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runLiveDemo = async (text: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Analysis failed.');
      setResult(data as ReviewResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run analysis.');
    } finally {
      setLoading(false);
    }
  };

  const handleTryExample = (sampleIndex: number) => {
    const sample = SAMPLE_REQUESTS[sampleIndex] ?? SAMPLE_REQUESTS[0];
    setInputText(sample.requestText);
    void runLiveDemo(sample.requestText);
  };

  const confirmed = result?.findings.filter((f) => f.status === 'confirmed') ?? [];
  const unclear = result?.findings.filter((f) => f.status === 'unclear') ?? [];
  const missing = result?.findings.filter((f) => f.status === 'missing') ?? [];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 bg-[#0B1733] text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#14B8A6]" aria-hidden="true" />
          <span className="text-sm font-semibold">
            Live Verification Sandbox (Powered by /api/review)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleTryExample(0)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#14B8A6] text-white transition-colors"
          >
            Try an example: Vague Website
          </button>
          <button
            type="button"
            onClick={() => handleTryExample(1)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            Try Bakery Request
          </button>
          <button
            type="button"
            onClick={() => handleTryExample(5)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            Try Conflict Example
          </button>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <label
            htmlFor="landing-demo-input"
            className="block text-xs font-semibold uppercase tracking-wider text-[#64748B]"
          >
            Client Request
          </label>
          <textarea
            id="landing-demo-input"
            rows={5}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-[#F7F9FC] p-3.5 text-sm text-[#14213D] focus:border-[#0D9488] focus:bg-white focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void runLiveDemo(inputText)}
              disabled={loading || inputText.trim().length < 5}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1733] hover:bg-[#14213D] text-white text-xs font-semibold px-4 py-2.5 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Run Real Verification
                </>
              )}
            </button>
            <Link
              href="/app"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:underline"
            >
              Open full workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {error && (
            <p className="text-xs text-[#DC3545] bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </p>
          )}
        </div>

        <div className="lg:col-span-7">
          {!result ? (
            <div className="h-full min-h-[210px] rounded-xl border border-dashed border-slate-300 bg-[#F7F9FC] flex flex-col items-center justify-center p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0B1733]">
                Click &ldquo;Try an example&rdquo; or &ldquo;Run Real Verification&rdquo;
              </p>
              <p className="text-xs text-[#64748B] max-w-md">
                This embedded preview calls the real BriefReady verification pipeline and displays actual confirmed quotes, unclear phrasing, and missing blockers.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-[#F7F9FC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <span className="text-xs font-bold text-[#0B1733]">
                  {result.readiness.headline}
                </span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-white border border-slate-200 text-[#64748B]">
                  Verified {result.verifiedQuoteCount}/{result.totalQuoteCount} quotes ·{' '}
                  {result.analysisMode === 'live_ai' ? 'Live Gemini' : 'Deterministic Engine'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-white border border-[#A7F3D0] p-3 space-y-1.5">
                  <div className="font-bold text-[#138A62] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmed ({confirmed.length})
                  </div>
                  {confirmed.length === 0 ? (
                    <p className="text-[#64748B]">None verified.</p>
                  ) : (
                    <ul className="space-y-1 text-[#14213D]">
                      {confirmed.slice(0, 4).map((f) => (
                        <li key={f.id}>
                          <strong>{f.dimension}:</strong> {f.value}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg bg-white border border-[#FDE68A] p-3 space-y-1.5">
                  <div className="font-bold text-[#B45309] flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Unclear ({unclear.length})
                  </div>
                  {unclear.length === 0 ? (
                    <p className="text-[#64748B]">None detected.</p>
                  ) : (
                    <ul className="space-y-1 text-[#14213D]">
                      {unclear.slice(0, 4).map((f) => (
                        <li key={f.id}>
                          &ldquo;{f.quote?.text ?? f.label}&rdquo;
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg bg-white border border-[#FECACA] p-3 space-y-1.5">
                  <div className="font-bold text-[#DC3545] flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" />
                    Missing ({missing.length})
                  </div>
                  <ul className="space-y-1 text-[#14213D]">
                    {missing.slice(0, 4).map((f) => (
                      <li key={f.id}>{f.dimension}</li>
                    ))}
                    {missing.length > 4 && (
                      <li className="text-[#64748B]">+{missing.length - 4} more</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import {
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Cpu,
  Code2,
  AlertCircle,
} from 'lucide-react';
import type { ReviewResponse } from '@/lib/validation/schemas';
import { cn } from '@/lib/utils';

interface TrustCenterProps {
  review: ReviewResponse;
}

export function TrustCenter({ review }: TrustCenterProps) {
  const [expanded, setExpanded] = useState(false);
  const m = review.verificationMetrics;

  return (
    <section
      aria-label="Trust and Verification Center"
      className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
    >
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#F7F9FC] border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0B1733] text-[#14B8A6] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0B1733]">
              Trust & Verification Center
            </h2>
            <p className="text-xs text-[#64748B]">
              Verified {review.verifiedQuoteCount} of {review.totalQuoteCount} quotes ·{' '}
              {review.demotedCount} demoted ·{' '}
              {review.analysisMode === 'live_ai'
                ? `${m.runsCompleted}/${m.runsRequested} AI runs`
                : review.analysisMode === 'cached_demo'
                  ? 'Cached Judge Demo'
                  : 'Deterministic Fallback Mode'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1733] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
          aria-expanded={expanded}
        >
          <span>{expanded ? 'Hide verification pipeline' : 'Inspect verification pipeline'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Key verification metrics bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-center">
        <MetricCell label="Proposed Findings" value={String(m.totalProposedFindings)} />
        <MetricCell
          label="Verified Quotes"
          value={`${m.verifiedQuoteCount}/${review.totalQuoteCount}`}
          accent="text-[#138A62]"
        />
        <MetricCell
          label="Quotes Rejected"
          value={String(m.rejectedQuoteCount)}
          accent={m.rejectedQuoteCount > 0 ? 'text-[#DC3545]' : undefined}
        />
        <MetricCell
          label="Findings Demoted"
          value={String(m.demotedCount)}
          accent={m.demotedCount > 0 ? 'text-[#D97706]' : undefined}
        />
        <MetricCell
          label="Unsupported Values Blocked"
          value={String(m.unsupportedConcreteValuesRejected)}
        />
        <MetricCell
          label="Run Agreement"
          value={
            review.analysisMode === 'live_ai'
              ? `${m.runsCompleted}/${m.runsRequested} runs`
              : review.analysisMode === 'cached_demo'
                ? '3/3 cached'
                : 'Rule-based'
          }
        />
      </div>

      {review.warnings.length > 0 && (
        <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 space-y-1">
          {review.warnings.map((w, idx) => (
            <div key={idx} className="flex items-start gap-2 text-xs text-amber-900">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {expanded && (
        <div className="p-4 border-t border-slate-200 space-y-4 bg-white">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2.5">
              AI vs. Deterministic Code Execution Pipeline
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {review.pipelineStages.map((stage, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-200 p-3 bg-[#F7F9FC] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0B1733]">
                      {i + 1}. {stage.name}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded',
                        stage.actor === 'Code'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-sky-100 text-sky-900'
                      )}
                    >
                      {stage.actor === 'Code' ? (
                        <Code2 className="w-2.5 h-2.5" />
                      ) : (
                        <Cpu className="w-2.5 h-2.5" />
                      )}
                      {stage.actor}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    {stage.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-[#14213D]">
            <strong>Boundary Guarantee:</strong> The LLM proposes candidate interpretations,
            but ordinary TypeScript code verifies exact character offsets, blocks unsupported
            dates/numbers, demotes hedged terms, enforces all 12 gap dimensions, and
            detects conflicts.
          </div>
        </div>
      )}
    </section>
  );
}

function MetricCell({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="px-3 py-2.5">
      <div className={cn('text-sm font-bold text-[#0B1733]', accent)}>{value}</div>
      <div className="text-[11px] text-[#64748B]">{label}</div>
    </div>
  );
}

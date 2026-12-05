'use client';

import React, { useMemo, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Lock,
  Quote,
} from 'lucide-react';
import type { ConflictItem, Finding } from '@/lib/validation/schemas';
import { cn } from '@/lib/utils';

interface EvidenceExplorerProps {
  originalRequest: string;
  findings: Finding[];
  conflicts: ConflictItem[];
  activeFindingId: string | null;
  onSelectFinding: (findingId: string) => void;
}

interface TextSegment {
  text: string;
  start: number;
  end: number;
  finding: Finding | null;
  isConflict: boolean;
}

export function EvidenceExplorer({
  originalRequest,
  findings,
  conflicts,
  activeFindingId,
  onSelectFinding,
}: EvidenceExplorerProps) {
  const spanRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!activeFindingId) return;
    const el = spanRefs.current[activeFindingId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeFindingId]);

  const conflictRanges = useMemo(() => {
    const ranges: Array<{ start: number; end: number }> = [];
    for (const c of conflicts) {
      ranges.push({ start: c.quoteA.start, end: c.quoteA.end });
      ranges.push({ start: c.quoteB.start, end: c.quoteB.end });
    }
    return ranges;
  }, [conflicts]);

  const segments = useMemo<TextSegment[]>(() => {
    const quotedFindings = findings
      .filter((f) => f.quote && f.status !== 'missing')
      .sort((a, b) => a.quote!.start - b.quote!.start);

    if (quotedFindings.length === 0) {
      return [
        {
          text: originalRequest,
          start: 0,
          end: originalRequest.length,
          finding: null,
          isConflict: false,
        },
      ];
    }

    const result: TextSegment[] = [];
    let cursor = 0;

    for (const f of quotedFindings) {
      const q = f.quote!;
      if (q.start < cursor) {
        // Overlapping quote span: skip duplicate overlap so text renders verbatim once
        continue;
      }
      if (q.start > cursor) {
        result.push({
          text: originalRequest.slice(cursor, q.start),
          start: cursor,
          end: q.start,
          finding: null,
          isConflict: false,
        });
      }
      const isConflict = conflictRanges.some(
        (r) => q.start < r.end && q.end > r.start
      );
      result.push({
        text: originalRequest.slice(q.start, q.end),
        start: q.start,
        end: q.end,
        finding: f,
        isConflict,
      });
      cursor = q.end;
    }

    if (cursor < originalRequest.length) {
      result.push({
        text: originalRequest.slice(cursor),
        start: cursor,
        end: originalRequest.length,
        finding: null,
        isConflict: false,
      });
    }

    return result;
  }, [originalRequest, findings, conflictRanges]);

  const quotedCount = findings.filter((f) => f.quote && f.status !== 'missing').length;

  return (
    <section
      aria-label="Original Client Request Evidence Explorer"
      className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-full"
    >
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Quote className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#0B1733]">
              Panel A · Original Request
            </h2>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            Verbatim client wording ({originalRequest.length} chars · {quotedCount} highlighted spans)
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-slate-100 text-slate-600 border border-slate-200"
          title="Original client evidence cannot be edited"
        >
          <Lock className="w-3 h-3" aria-hidden="true" />
          Read-only evidence
        </span>
      </div>

      {/* Legend (never color alone) */}
      <div className="px-4 py-2 bg-[#F7F9FC] border-b border-slate-200 flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1 text-[#064E3B] font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#138A62]" aria-hidden="true" />
          <span className="evidence-confirmed">Confirmed quote</span>
        </span>
        <span className="inline-flex items-center gap-1 text-[#78350F] font-medium">
          <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
          <span className="evidence-unclear">Unclear phrase</span>
        </span>
        {conflicts.length > 0 && (
          <span className="inline-flex items-center gap-1 text-[#7F1D1D] font-medium">
            <ShieldAlert className="w-3.5 h-3.5 text-[#DC3545]" aria-hidden="true" />
            <span className="evidence-conflict">Conflict</span>
          </span>
        )}
      </div>

      <div className="p-4 flex-1 overflow-y-auto max-h-[540px]">
        <div className="text-sm leading-7 text-[#14213D] whitespace-pre-wrap break-words font-normal bg-[#F7F9FC] rounded-lg p-4 border border-slate-200">
          {segments.map((seg, i) => {
            if (!seg.finding) {
              return <React.Fragment key={i}>{seg.text}</React.Fragment>;
            }

            const f = seg.finding;
            const isActive = activeFindingId === f.id;
            const styleClass = seg.isConflict
              ? 'evidence-conflict'
              : f.status === 'confirmed'
                ? 'evidence-confirmed'
                : 'evidence-unclear';

            return (
              <button
                key={`${f.id}-${seg.start}`}
                ref={(el) => {
                  spanRefs.current[f.id] = el;
                }}
                type="button"
                onClick={() => onSelectFinding(f.id)}
                title={`${f.dimension} (${f.status.toUpperCase()}) · chars ${seg.start}–${seg.end}`}
                className={cn(
                  'inline text-left cursor-pointer transition-all mx-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1733]',
                  styleClass,
                  isActive && 'evidence-active-ring font-medium'
                )}
              >
                <span className="inline-flex items-center gap-1 align-baseline">
                  {seg.isConflict ? (
                    <ShieldAlert className="w-3 h-3 inline shrink-0" aria-hidden="true" />
                  ) : f.status === 'confirmed' ? (
                    <CheckCircle2 className="w-3 h-3 inline shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 inline shrink-0" aria-hidden="true" />
                  )}
                  <span>{seg.text}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium text-[#64748B]">
            Click any highlighted phrase above to jump to its finding, or select a finding in Panel B to locate its exact character offsets.
          </p>
          {activeFindingId && (() => {
            const active = findings.find((f) => f.id === activeFindingId);
            if (!active || !active.quote) return null;
            return (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs text-[#14213D]">
                <span className="font-semibold">Selected Span:</span>{' '}
                <span>{active.dimension}</span> ·{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200">
                  chars {active.quote.start}–{active.quote.end}
                </code>
              </div>
            );
          })()}
        </div>
      </div>
    </section>
  );
}

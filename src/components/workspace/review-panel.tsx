'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldAlert,
  Info,
  MessageSquarePlus,
  MapPin,
  X,
  Send,
} from 'lucide-react';
import type { ConflictItem, Finding } from '@/lib/validation/schemas';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';

interface ReviewPanelProps {
  findings: Finding[];
  conflicts: ConflictItem[];
  activeFindingId: string | null;
  onSelectFinding: (findingId: string) => void;
  onSubmitClientReply: (findingId: string, replyText: string) => void;
}

export function ReviewPanel({
  findings,
  conflicts,
  activeFindingId,
  onSelectFinding,
  onSubmitClientReply,
}: ReviewPanelProps) {
  const [auditFinding, setAuditFinding] = useState<Finding | null>(null);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!activeFindingId) return;
    const el = cardRefs.current[activeFindingId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeFindingId]);

  const confirmed = findings.filter((f) => f.status === 'confirmed');
  const unclear = findings.filter((f) => f.status === 'unclear');
  const missing = findings.filter((f) => f.status === 'missing');

  const handleReplySubmit = (findingId: string) => {
    if (!replyDraft.trim()) return;
    onSubmitClientReply(findingId, replyDraft.trim());
    setReplyDraft('');
    setReplyTargetId(null);
  };

  return (
    <section
      aria-label="Requirement Review Panel"
      className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-full relative"
    >
      <div className="px-4 py-3.5 border-b border-slate-200">
        <h2 className="text-sm font-semibold text-[#0B1733]">
          Panel B · Requirement Review
        </h2>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#138A62] border border-[#A7F3D0]">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            {confirmed.length} Confirmed
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            {unclear.length} Unclear
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#DC3545] border border-[#FECACA]">
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            {missing.length} Missing
          </span>
        </div>
      </div>

      <div className="p-4 space-y-5 flex-1 overflow-y-auto max-h-[540px]">
        {/* Conflict warnings */}
        {conflicts.length > 0 && (
          <div className="space-y-2.5" role="region" aria-label="Detected conflicts">
            {conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs space-y-2"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[#991B1B]">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Potential conflict detected — {conflict.title}</span>
                </div>
                <p className="text-[#7F1D1D] leading-relaxed">{conflict.explanation}</p>
                <div className="grid grid-cols-1 gap-1.5">
                  <div className="bg-white/80 rounded px-2 py-1 border border-red-200 text-[#14213D]">
                    <span className="font-semibold">Quote 1:</span> &ldquo;{conflict.quoteA.text}&rdquo;{' '}
                    <span className="text-[11px] text-slate-500">
                      (chars {conflict.quoteA.start}–{conflict.quoteA.end})
                    </span>
                  </div>
                  <div className="bg-white/80 rounded px-2 py-1 border border-red-200 text-[#14213D]">
                    <span className="font-semibold">Quote 2:</span> &ldquo;{conflict.quoteB.text}&rdquo;{' '}
                    <span className="text-[11px] text-slate-500">
                      (chars {conflict.quoteB.start}–{conflict.quoteB.end})
                    </span>
                  </div>
                </div>
                <p className="text-[#991B1B] font-medium">
                  Clarification: {conflict.clarificationQuestion}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* CONFIRMED GROUP */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#138A62] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Confirmed ({confirmed.length})
          </h3>
          {confirmed.length === 0 ? (
            <p className="text-xs text-[#64748B] bg-slate-50 rounded-lg p-3 border border-slate-200">
              No confirmed requirements could be verified from the client&apos;s exact words.
            </p>
          ) : (
            confirmed.map((f) => (
              <FindingCard
                key={f.id}
                finding={f}
                isActive={activeFindingId === f.id}
                cardRef={(el) => {
                  cardRefs.current[f.id] = el;
                }}
                onSelect={() => onSelectFinding(f.id)}
                onOpenAudit={() => setAuditFinding(f)}
                isReplying={replyTargetId === f.id}
                replyDraft={replyDraft}
                onStartReply={() => {
                  setReplyTargetId(f.id);
                  setReplyDraft('');
                }}
                onCancelReply={() => setReplyTargetId(null)}
                onReplyDraftChange={setReplyDraft}
                onSubmitReply={() => handleReplySubmit(f.id)}
              />
            ))
          )}
        </div>

        {/* UNCLEAR GROUP */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            Unclear ({unclear.length})
          </h3>
          {unclear.length === 0 ? (
            <p className="text-xs text-[#64748B] bg-slate-50 rounded-lg p-3 border border-slate-200">
              No ambiguous statements detected.
            </p>
          ) : (
            unclear.map((f) => (
              <FindingCard
                key={f.id}
                finding={f}
                isActive={activeFindingId === f.id}
                cardRef={(el) => {
                  cardRefs.current[f.id] = el;
                }}
                onSelect={() => onSelectFinding(f.id)}
                onOpenAudit={() => setAuditFinding(f)}
                isReplying={replyTargetId === f.id}
                replyDraft={replyDraft}
                onStartReply={() => {
                  setReplyTargetId(f.id);
                  setReplyDraft('');
                }}
                onCancelReply={() => setReplyTargetId(null)}
                onReplyDraftChange={setReplyDraft}
                onSubmitReply={() => handleReplySubmit(f.id)}
              />
            ))
          )}
        </div>

        {/* MISSING GROUP */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#DC3545] flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            Missing ({missing.length})
          </h3>
          {missing.length === 0 ? (
            <p className="text-xs text-[#64748B] bg-slate-50 rounded-lg p-3 border border-slate-200">
              All 12 core project dimensions were addressed by the client.
            </p>
          ) : (
            missing.map((f) => (
              <FindingCard
                key={f.id}
                finding={f}
                isActive={activeFindingId === f.id}
                cardRef={(el) => {
                  cardRefs.current[f.id] = el;
                }}
                onSelect={() => onSelectFinding(f.id)}
                onOpenAudit={() => setAuditFinding(f)}
                isReplying={replyTargetId === f.id}
                replyDraft={replyDraft}
                onStartReply={() => {
                  setReplyTargetId(f.id);
                  setReplyDraft('');
                }}
                onCancelReply={() => setReplyTargetId(null)}
                onReplyDraftChange={setReplyDraft}
                onSubmitReply={() => handleReplySubmit(f.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* "Why this status?" Verification Audit Modal */}
      {auditFinding && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Why this status verification audit"
        >
          <div className="bg-white rounded-xl max-w-lg w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 bg-[#0B1733] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">
                  Why this status? — Verification Audit
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {auditFinding.dimension} · {auditFinding.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditFinding(null)}
                className="p-1 rounded-md hover:bg-white/10 text-slate-300 hover:text-white"
                aria-label="Close audit modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-[#14213D]">
              <div className="grid grid-cols-1 gap-2.5">
                <AuditRow
                  step="1. Original Client Quote"
                  value={
                    auditFinding.quote
                      ? `"${auditFinding.quote.text}" (chars ${auditFinding.quote.start}–${auditFinding.quote.end})`
                      : 'None — topic not mentioned in original request.'
                  }
                />
                <AuditRow
                  step="2. AI-Proposed Interpretation"
                  value={
                    auditFinding.verification.proposedInterpretation ||
                    auditFinding.value ||
                    auditFinding.label
                  }
                />
                <AuditRow
                  step="3. Deterministic Quote Verification"
                  value={
                    auditFinding.status === 'missing'
                      ? 'Not applicable (missing dimension)'
                      : auditFinding.verification.quoteVerified
                        ? 'PASSED — Exact substring verified in original request.'
                        : 'FAILED — Could not verify substring.'
                  }
                />
                <AuditRow
                  step="4. Deterministic Value & Hedging Check"
                  value={
                    auditFinding.status === 'missing'
                      ? 'Not applicable'
                      : auditFinding.verification.valueVerified
                        ? 'PASSED — Concrete values supported and no subjective hedging found.'
                        : `FAILED — ${auditFinding.verification.demotionReasons.join(' ')}`
                  }
                />
                <AuditRow
                  step="5. Multi-Run Agreement Result"
                  value={
                    auditFinding.agreement?.label ??
                    'Single-run or deterministic rule evaluation.'
                  }
                />
                <AuditRow
                  step="6. Cross-Check Audit"
                  value={
                    auditFinding.verification.crossCheckPassed === null
                      ? 'Not run for non-confirmed / cached / fallback item.'
                      : auditFinding.verification.crossCheckPassed
                        ? 'PASSED — Quote alone supports proposed value.'
                        : 'REJECTED — Cross-check determined quote alone does not prove value.'
                  }
                />
                <AuditRow
                  step="7. Final Classification & Reason"
                  value={`${auditFinding.status.toUpperCase()} (${auditFinding.decisionType}) — ${auditFinding.reason}`}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function AuditRow({ step, value }: { step: string; value: string }) {
  return (
    <div className="rounded-lg bg-[#F7F9FC] border border-slate-200 p-2.5">
      <div className="font-semibold text-[#0B1733] mb-0.5">{step}</div>
      <div className="text-[#14213D] leading-relaxed">{value}</div>
    </div>
  );
}

interface FindingCardProps {
  finding: Finding;
  isActive: boolean;
  cardRef: (el: HTMLDivElement | null) => void;
  onSelect: () => void;
  onOpenAudit: () => void;
  isReplying: boolean;
  replyDraft: string;
  onStartReply: () => void;
  onCancelReply: () => void;
  onReplyDraftChange: (val: string) => void;
  onSubmitReply: () => void;
}

function FindingCard({
  finding,
  isActive,
  cardRef,
  onSelect,
  onOpenAudit,
  isReplying,
  replyDraft,
  onStartReply,
  onCancelReply,
  onReplyDraftChange,
  onSubmitReply,
}: FindingCardProps) {
  return (
    <div
      ref={cardRef}
      className={cn(
        'rounded-lg border p-3 transition-all text-xs space-y-2',
        isActive
          ? 'border-[#0B1733] ring-1 ring-[#0B1733] bg-slate-50/70'
          : 'border-slate-200 bg-white hover:border-slate-300'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={finding.status} decisionType={finding.decisionType} />
            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
              {finding.priority}
            </span>
            {finding.verification.demoted && (
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                Demoted by verifier
              </span>
            )}
          </div>
          <div className="font-semibold text-[#0B1733] text-[13px]">
            {finding.dimension} · {finding.label}
          </div>
        </div>
      </div>

      {finding.value && (
        <div className="text-[#14213D] font-medium bg-emerald-50/60 border border-emerald-100 rounded px-2.5 py-1.5">
          Accepted value: {finding.value}
        </div>
      )}

      {finding.quote && (
        <button
          type="button"
          onClick={onSelect}
          className="w-full text-left rounded bg-[#F7F9FC] hover:bg-slate-100 border border-slate-200 px-2.5 py-1.5 flex items-start justify-between gap-2 transition-colors"
        >
          <span className="text-[#14213D] italic">
            &ldquo;{finding.quote.text}&rdquo;
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#0D9488] font-medium shrink-0">
            <MapPin className="w-3 h-3" aria-hidden="true" />
            {finding.quote.start}–{finding.quote.end}
          </span>
        </button>
      )}

      <p className="text-[#64748B] leading-relaxed">{finding.reason}</p>

      {finding.suggestedClarification && finding.status !== 'confirmed' && (
        <p className="text-[#0B1733] bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
          <span className="font-semibold">Clarification needed:</span>{' '}
          {finding.suggestedClarification}
        </p>
      )}

      {finding.clientReplyNote && (
        <div
          className={cn(
            'rounded p-2 border text-[11px] space-y-1',
            finding.clientReplyNote.changeType === 'contradiction'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-teal-50 border-teal-200 text-teal-950'
          )}
        >
          <div className="font-semibold">
            {finding.source === 'client_reply'
              ? 'Confirmed from client reply'
              : 'Client reply logged (review needed)'}
          </div>
          <div>Client reply: &ldquo;{finding.clientReplyNote.replyText}&rdquo;</div>
        </div>
      )}

      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
        <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
          <span>
            Source:{' '}
            <strong className="text-[#14213D]">
              {finding.source === 'client_reply'
                ? 'Client reply'
                : 'Original request'}
            </strong>
          </span>
          {finding.agreement && (
            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
              {finding.agreement.label}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0D9488] hover:underline"
          >
            <Info className="w-3 h-3" aria-hidden="true" />
            Why this status?
          </button>
          <button
            type="button"
            onClick={onStartReply}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0B1733] hover:text-[#0D9488]"
          >
            <MessageSquarePlus className="w-3 h-3" aria-hidden="true" />
            Log client reply
          </button>
        </div>
      </div>

      {isReplying && (
        <div className="pt-2 space-y-2">
          <label className="block text-[11px] font-medium text-[#14213D]">
            Enter client&apos;s follow-up answer (stored in local session only):
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={replyDraft}
              onChange={(e) => onReplyDraftChange(e.target.value)}
              placeholder="e.g., Launch date is 20 November 2026"
              className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#0D9488] focus:outline-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSubmitReply();
              }}
            />
            <button
              type="button"
              onClick={onSubmitReply}
              className="inline-flex items-center gap-1 rounded-md bg-[#0D9488] text-white px-2.5 py-1.5 text-xs font-medium hover:bg-[#0B7C72]"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              Validate
            </button>
            <button
              type="button"
              onClick={onCancelReply}
              className="rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

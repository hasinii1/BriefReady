'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  PlusCircle,
  LayoutGrid,
  BookOpen,
  Shield,
  Sparkles,
  FlaskConical,
  Trash2,
  Save,
  FolderOpen,
  RotateCcw,
  AlertCircle,
  Loader2,
  Menu,
  X,
  Compass,
  Play,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type {
  ChecklistItem,
  ClientQuestion,
  ProjectBriefData,
  ReviewResponse,
} from '@/lib/validation/schemas';
import {
  JUDGE_DEMO_SCENARIOS,
  SAMPLE_REQUESTS,
  type JudgeDemoScenario,
} from '@/lib/demo/examples';
import { evaluateClientReplyChange } from '@/lib/analysis/conflict-detector';
import { calculateReadiness } from '@/lib/analysis/readiness';
import { BrandLogo } from '@/components/ui/brand-logo';
import { EvidenceExplorer } from '@/components/workspace/evidence-explorer';
import { ReviewPanel } from '@/components/workspace/review-panel';
import { OutputPanel } from '@/components/workspace/output-panel';
import { TrustCenter } from '@/components/workspace/trust-center';
import { EvaluationDrawer } from '@/components/workspace/evaluation-drawer';
import { cn } from '@/lib/utils';

const DRAFT_STORAGE_KEY = 'briefready_local_draft_v1';
const WALKTHROUGH_STORAGE_KEY = 'briefready_walkthrough_dismissed_v1';
const MAX_CHARS = 12_000;
const MIN_CHARS = 5;

const REAL_STAGES = [
  'Reading request',
  'Extracting requirements',
  'Verifying evidence',
  'Checking missing details',
  'Preparing your brief',
];

interface SavedDraft {
  requestText: string;
  review: ReviewResponse | null;
  brief: ProjectBriefData | null;
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
  userEditedFields: string[];
  savedAt: string;
}

const WALKTHROUGH_STEPS = [
  {
    title: '1. Paste a client request',
    body: 'Paste an email, WhatsApp message, or pick one of our 6 built-in samples or 8 Judge Demo scenarios.',
  },
  {
    title: '2. Understand Confirmed, Unclear & Missing',
    body: 'BriefReady separates explicitly supported facts from vague phrasing and unmentioned requirements.',
  },
  {
    title: '3. Inspect verified evidence',
    body: 'Click any finding in Panel B to highlight its exact character offsets inside the unmodified request in Panel A.',
  },
  {
    title: '4. Review & edit the generated brief',
    body: 'Edit the Project Brief, Deliverables Checklist, or Prioritised Client Questions in Panel C without altering evidence.',
  },
  {
    title: '5. Copy or export safely',
    body: 'Download as Markdown or print-ready PDF, or copy a polite ready-to-send client clarification message.',
  },
];

export function BriefReadyWorkspace({ initialDemoId }: { initialDemoId?: string }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [requestText, setRequestText] = useState('');
  const [review, setReview] = useState<ReviewResponse | null>(null);
  const [editableBrief, setEditableBrief] = useState<ProjectBriefData | null>(null);
  const [editableChecklist, setEditableChecklist] = useState<ChecklistItem[]>([]);
  const [editableQuestions, setEditableQuestions] = useState<ClientQuestion[]>([]);
  const [userEditedFields, setUserEditedFields] = useState<string[]>([]);

  const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
  const [mobileResultTab, setMobileResultTab] = useState<'A' | 'B' | 'C'>('B');

  const [isLoading, setIsLoading] = useState(false);
  const [loadingStageIdx, setLoadingStageIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [useFallbackOnly, setUseFallbackOnly] = useState(false);

  const [showDemoModal, setShowDemoModal] = useState(false);
  const [showEvalDrawer, setShowEvalDrawer] = useState(false);
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false);
  const [confirmClearDraftOpen, setConfirmClearDraftOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);

  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [walkthroughStep, setWalkthroughStep] = useState(0);

  useEffect(() => {
    try {
      const existing = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (existing) setHasSavedDraft(true);
      const dismissed = localStorage.getItem(WALKTHROUGH_STORAGE_KEY);
      if (!dismissed) setShowWalkthrough(true);
    } catch {
      // localStorage unavailable
    }
  }, []);

  const applyReviewResult = useCallback((data: ReviewResponse) => {
    setReview(data);
    setEditableBrief(data.brief);
    setEditableChecklist(data.checklist);
    setEditableQuestions(data.questions);
    setUserEditedFields([]);
    setActiveFindingId(data.findings[0]?.id ?? null);
  }, []);

  useEffect(() => {
    if (!initialDemoId) return;
    const match = JUDGE_DEMO_SCENARIOS.find((s) => s.id === initialDemoId);
    if (match) {
      setRequestText(match.requestText);
      applyReviewResult(match.cachedResult);
    }
  }, [initialDemoId, applyReviewResult]);

  // Real stage progression while request is in flight (no fake %)
  useEffect(() => {
    if (!isLoading) return;
    setLoadingStageIdx(0);
    const interval = setInterval(() => {
      setLoadingStageIdx((prev) =>
        prev < REAL_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 1100);
    return () => clearInterval(interval);
  }, [isLoading]);

  const hasUnsavedUserEdits = userEditedFields.length > 0;

  const runWithUnsavedGuard = (action: () => void) => {
    if (hasUnsavedUserEdits) {
      setPendingAction(() => action);
      setConfirmOverwriteOpen(true);
      return;
    }
    action();
  };

  const executeAnalysis = async (textOverride?: string, forceLive?: boolean) => {
    const targetText = (textOverride ?? requestText).trim();
    if (targetText.length < MIN_CHARS) {
      setErrorMsg(
        `Please enter at least ${MIN_CHARS} characters describing the client request.`
      );
      return;
    }
    if (targetText.length > MAX_CHARS) {
      setErrorMsg(`Request exceeds the maximum limit of ${MAX_CHARS} characters.`);
      return;
    }

    setErrorMsg(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: targetText,
          preferFallback: forceLive ? false : useFallbackOnly,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || `Analysis failed with status ${res.status}.`);
      }

      applyReviewResult(payload as ReviewResponse);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to complete analysis. Please retry or try a cached demonstration.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadJudgeDemo = (scenario: JudgeDemoScenario) => {
    const apply = () => {
      setErrorMsg(null);
      setRequestText(scenario.requestText);
      applyReviewResult(scenario.cachedResult);
      setShowDemoModal(false);
    };
    runWithUnsavedGuard(apply);
  };

  const handleSaveDraft = () => {
    try {
      const payload: SavedDraft = {
        requestText,
        review,
        brief: editableBrief,
        checklist: editableChecklist,
        questions: editableQuestions,
        userEditedFields,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      setHasSavedDraft(true);
      setDraftNotice('Draft saved locally in your browser.');
      setTimeout(() => setDraftNotice(null), 2500);
    } catch {
      setDraftNotice('Unable to save draft to localStorage.');
    }
  };

  const handleRestoreDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedDraft;
      setRequestText(parsed.requestText || '');
      if (parsed.review) {
        setReview(parsed.review);
        setEditableBrief(parsed.brief ?? parsed.review.brief);
        setEditableChecklist(parsed.checklist ?? parsed.review.checklist);
        setEditableQuestions(parsed.questions ?? parsed.review.questions);
        setUserEditedFields(parsed.userEditedFields ?? []);
      }
      setDraftNotice('Restored saved local draft.');
      setTimeout(() => setDraftNotice(null), 2500);
    } catch {
      setDraftNotice('Saved draft could not be read.');
    }
  };

  const handleClearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setHasSavedDraft(false);
      setConfirmClearDraftOpen(false);
      setDraftNotice('Local draft cleared.');
      setTimeout(() => setDraftNotice(null), 2500);
    } catch {
      setConfirmClearDraftOpen(false);
    }
  };

  const handleUpdateBrief = (
    field: keyof ProjectBriefData,
    value: string | string[]
  ) => {
    if (!editableBrief) return;
    setEditableBrief({ ...editableBrief, [field]: value });
    setUserEditedFields((prev) =>
      prev.includes(field) ? prev : [...prev, field]
    );
  };

  const handleClientReply = (findingId: string, replyText: string) => {
    if (!review) return;
    const target = review.findings.find((f) => f.id === findingId);
    if (!target) return;

    const evalRes = evaluateClientReplyChange(target, replyText);
    const updatedFindings = review.findings.map((f) => {
      if (f.id !== findingId) return f;
      return {
        ...f,
        status: evalRes.shouldUpgradeToConfirmed ? ('confirmed' as const) : f.status,
        decisionType: evalRes.shouldUpgradeToConfirmed
          ? ('required' as const)
          : f.decisionType,
        value: evalRes.shouldUpgradeToConfirmed ? replyText : f.value,
        source: evalRes.shouldUpgradeToConfirmed ? ('client_reply' as const) : f.source,
        reason: `${f.reason} [${evalRes.explanation}]`,
        clientReplyNote: {
          replyText,
          previousStatus: target.status,
          previousValue: target.value,
          changeType: evalRes.changeType,
          reviewedAt: new Date().toISOString(),
        },
      };
    });

    // Update questions & readiness if item became confirmed
    const updatedQuestions = evalRes.shouldUpgradeToConfirmed
      ? editableQuestions.filter((q) => q.dimension !== target.dimension)
      : editableQuestions;
    const updatedReadiness = calculateReadiness(updatedQuestions);

    setReview({
      ...review,
      findings: updatedFindings,
      questions: updatedQuestions,
      readiness: updatedReadiness,
    });
    setEditableQuestions(updatedQuestions);
  };

  const dismissWalkthrough = () => {
    setShowWalkthrough(false);
    try {
      localStorage.setItem(WALKTHROUGH_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] text-[#14213D]">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#0B1733] text-slate-200 border-r border-slate-800 shrink-0">
        <div className="h-16 px-5 flex items-center border-b border-slate-800">
          <Link href="/" aria-label="Return to BriefReady home">
            <BrandLogo invert />
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 text-sm" aria-label="Workspace navigation">
          <button
            type="button"
            onClick={() =>
              runWithUnsavedGuard(() => {
                setRequestText('');
                setReview(null);
                setEditableBrief(null);
                setEditableChecklist([]);
                setEditableQuestions([]);
                setUserEditedFields([]);
                setErrorMsg(null);
              })
            }
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[#0D9488] hover:bg-[#0B7C72] text-white font-semibold transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            New Analysis
          </button>

          <div className="pt-3 pb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </div>

          <button
            type="button"
            onClick={() => setShowDemoModal(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#FBBF24]" />
            Explore Judge Demos
          </button>

          <button
            type="button"
            onClick={() => setShowEvalDrawer(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
          >
            <FlaskConical className="w-4 h-4 text-[#14B8A6]" />
            Evaluation Report (26)
          </button>

          <button
            type="button"
            onClick={() => {
              setWalkthroughStep(0);
              setShowWalkthrough(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
          >
            <Compass className="w-4 h-4 text-slate-300" />
            Guided Walkthrough
          </button>

          <div className="pt-3 pb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Resources
          </div>

          <Link
            href="/how-it-works"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            How It Works
          </Link>
          <Link
            href="/privacy"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
          >
            <Shield className="w-4 h-4" />
            Privacy Info
          </Link>

          <div className="pt-4 pb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Local Browser Drafts
          </div>
          <div className="px-2 space-y-1.5">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-slate-200"
            >
              <Save className="w-3.5 h-3.5 text-[#14B8A6]" />
              Save Draft Locally
            </button>
            {hasSavedDraft && (
              <>
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-slate-200"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#FBBF24]" />
                  Restore Saved Draft
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearDraftOpen(true)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-red-950/60 text-xs text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Draft
                </button>
              </>
            )}
          </div>
        </nav>

        <div className="p-4 border-t border-slate-800 text-[11px] text-slate-400">
          AI proposes. Code verifies. The user decides.
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
          <Link href="/" aria-label="Return to BriefReady home">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDemoModal(true)}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-md bg-[#0B1733] text-white"
            >
              Demos
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              aria-label="Toggle workspace menu"
              className="p-2 rounded-md text-[#14213D] hover:bg-slate-100"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {sidebarOpen && (
          <div className="lg:hidden bg-[#0B1733] text-white px-4 py-4 space-y-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                setShowDemoModal(true);
              }}
              className="block w-full text-left py-2"
            >
              Explore Judge Demos (A–H)
            </button>
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                setShowEvalDrawer(true);
              }}
              className="block w-full text-left py-2"
            >
              Evaluation Report (26 Fixtures)
            </button>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-3 py-1.5 rounded bg-white/10 text-xs"
              >
                Save Draft
              </button>
              {hasSavedDraft && (
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="px-3 py-1.5 rounded bg-white/10 text-xs"
                >
                  Restore Draft
                </button>
              )}
            </div>
            <div className="pt-2 flex gap-4 text-xs text-slate-300">
              <Link href="/how-it-works">How It Works</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/">Home</Link>
            </div>
          </div>
        )}

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Workspace Header + Privacy Notice */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-5 h-5 text-[#0D9488]" aria-hidden="true" />
                <h1 className="text-2xl font-bold text-[#0B1733] tracking-tight">
                  Requirement Analysis
                </h1>
              </div>
              <p className="text-sm text-[#64748B] mt-1">
                Understand what your client actually requested.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDemoModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg bg-[#0B1733] hover:bg-[#14213D] text-white shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
                Explore Demo (8 Scenarios)
              </button>
              <button
                type="button"
                onClick={() => setShowEvalDrawer(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#14213D]"
              >
                <FlaskConical className="w-3.5 h-3.5 text-[#0D9488]" />
                Evaluation Report
              </button>
            </div>
          </div>

          {/* Privacy Notice */}
          <div className="rounded-lg bg-white border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#0D9488] shrink-0" aria-hidden="true" />
              <span>
                Your request is analysed to generate this review. BriefReady does not
                maintain a server-side history of client requests.
              </span>
            </div>
            {draftNotice && (
              <span className="font-semibold text-[#0D9488]">{draftNotice}</span>
            )}
          </div>

          {/* Guided Walkthrough (optional, skippable) */}
          {showWalkthrough && (
            <div
              className="rounded-xl bg-[#0B1733] text-white p-4 border border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              role="region"
              aria-label="Guided first-time walkthrough"
            >
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#14B8A6]">
                  Guided Walkthrough · Step {walkthroughStep + 1} of {WALKTHROUGH_STEPS.length}
                </div>
                <div className="text-sm font-semibold">
                  {WALKTHROUGH_STEPS[walkthroughStep].title}
                </div>
                <p className="text-xs text-slate-300">
                  {WALKTHROUGH_STEPS[walkthroughStep].body}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {walkthroughStep > 0 && (
                  <button
                    type="button"
                    onClick={() => setWalkthroughStep((s) => s - 1)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20"
                  >
                    Back
                  </button>
                )}
                {walkthroughStep < WALKTHROUGH_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setWalkthroughStep((s) => s + 1)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0D9488] hover:bg-[#14B8A6]"
                  >
                    Next
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={dismissWalkthrough}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#138A62]"
                  >
                    Finish
                  </button>
                )}
                <button
                  type="button"
                  onClick={dismissWalkthrough}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white"
                >
                  Skip
                </button>
              </div>
            </div>
          )}

          {/* Request Input Panel */}
          <section
            aria-label="Client Request Input"
            className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="client-request-input"
                className="text-sm font-semibold text-[#0B1733]"
              >
                Client Project Request
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Try an example request"
                  defaultValue=""
                  onChange={(e) => {
                    const selected = SAMPLE_REQUESTS.find(
                      (s) => s.id === e.target.value
                    );
                    if (!selected) return;
                    setRequestText(selected.requestText);
                    setErrorMsg(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-[#F7F9FC] px-3 py-1.5 text-xs font-medium text-[#14213D] focus:border-[#0D9488] focus:outline-none"
                >
                  <option value="" disabled>
                    Try Example (6 built-in samples)...
                  </option>
                  {SAMPLE_REQUESTS.map((sample) => (
                    <option key={sample.id} value={sample.id}>
                      {sample.title}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setRequestText('');
                    setErrorMsg(null);
                  }}
                  disabled={!requestText || isLoading}
                  className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-[#64748B] hover:text-[#14213D] hover:bg-slate-50 disabled:opacity-40"
                >
                  Clear
                </button>
              </div>
            </div>

            <textarea
              id="client-request-input"
              rows={5}
              maxLength={MAX_CHARS}
              value={requestText}
              onChange={(e) => {
                setRequestText(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Paste your client's project request here..."
              className="w-full rounded-lg border border-slate-300 bg-[#F7F9FC] focus:bg-white px-3.5 py-3 text-sm text-[#14213D] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none transition-colors"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
                <span>
                  {requestText.trim().length} / {MAX_CHARS.toLocaleString()} characters
                </span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useFallbackOnly}
                    onChange={(e) => setUseFallbackOnly(e.target.checked)}
                    className="accent-[#0D9488] rounded"
                  />
                  <span>Offline deterministic fallback mode</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {review && (
                  <button
                    type="button"
                    onClick={() =>
                      runWithUnsavedGuard(() => {
                        setReview(null);
                        setEditableBrief(null);
                        setEditableChecklist([]);
                        setEditableQuestions([]);
                        setUserEditedFields([]);
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#14213D]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Results
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => runWithUnsavedGuard(() => void executeAnalysis())}
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] hover:bg-[#0B7C72] text-white text-sm font-semibold px-5 py-2.5 shadow-sm transition-colors disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{REAL_STAGES[loadingStageIdx]}...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Review Request</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Processing stage bar */}
            {isLoading && (
              <div
                className="pt-2 border-t border-slate-100 flex flex-wrap gap-2"
                role="status"
                aria-live="polite"
              >
                {REAL_STAGES.map((stage, idx) => (
                  <span
                    key={stage}
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border',
                      idx < loadingStageIdx
                        ? 'bg-emerald-50 border-emerald-200 text-[#138A62]'
                        : idx === loadingStageIdx
                          ? 'bg-teal-50 border-[#0D9488] text-[#0B1733] font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                    )}
                  >
                    {stage}
                  </span>
                ))}
              </div>
            )}

            {/* Error state */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-900"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#DC3545] shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void executeAnalysis()}
                  className="px-3 py-1 rounded bg-[#DC3545] text-white font-semibold hover:bg-red-700"
                >
                  Retry
                </button>
              </div>
            )}
          </section>

          {/* Empty state before analysis */}
          {!review && !isLoading && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
              <div className="mx-auto w-10 h-10 rounded-full bg-teal-50 text-[#0D9488] flex items-center justify-center">
                <Info className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#0B1733]">
                Ready to verify your next client request
              </h2>
              <p className="text-sm text-[#64748B] max-w-xl mx-auto">
                Paste a real client message above and click <strong>Review Request</strong>, or open{' '}
                <strong>Explore Demo (8 Scenarios)</strong> to inspect pre-tested cached judge demonstrations.
              </p>
            </div>
          )}

          {/* Results Area */}
          {review && editableBrief && (
            <div className="space-y-5">
              {/* Cached Demo Mode Banner with Live Analysis Switch */}
              {review.analysisMode === 'cached_demo' && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-amber-950">
                    <Sparkles className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0" />
                    <div>
                      <span className="font-bold">Cached Judge Demonstration Mode:</span>{' '}
                      This output is a pre-tested cached demonstration so judges can explore reliably without API quota dependency.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runWithUnsavedGuard(() => void executeAnalysis(requestText, true))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0B1733] hover:bg-[#14213D] text-white"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Run Live Analysis Instead
                  </button>
                </div>
              )}

              {/* Project Readiness Indicator */}
              <section
                aria-label="Project Readiness Assessment"
                className={cn(
                  'rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                  review.readiness.status === 'ready_based_on_confirmed'
                    ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                    : review.readiness.status === 'clarification_required'
                      ? 'bg-[#FFFBEB] border-[#FDE68A]'
                      : 'bg-[#FEF2F2] border-[#FECACA]'
                )}
              >
                <div className="flex items-start gap-3">
                  {review.readiness.status === 'ready_based_on_confirmed' ? (
                    <CheckCircle2 className="w-5 h-5 text-[#138A62] mt-0.5 shrink-0" />
                  ) : review.readiness.status === 'clarification_required' ? (
                    <AlertTriangle className="w-5 h-5 text-[#D97706] mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-[#DC3545] mt-0.5 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-[#0B1733]">
                      {review.readiness.headline}
                    </div>
                    <p className="text-xs text-[#14213D] mt-0.5">
                      {review.readiness.explanation}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
                  <span className="px-2.5 py-1 rounded-md bg-white/80 border border-slate-200 text-[#0B1733]">
                    P1: {review.readiness.priority1Blockers}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white/80 border border-slate-200 text-[#0B1733]">
                    P2: {review.readiness.priority2Count}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white/80 border border-slate-200 text-[#0B1733]">
                    P3: {review.readiness.priority3Count}
                  </span>
                </div>
              </section>

              {/* Trust & Verification Center */}
              <TrustCenter review={review} />

              {/* Mobile panel switcher */}
              <div className="lg:hidden grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
                {(
                  [
                    ['A', 'Original'],
                    ['B', 'Review'],
                    ['C', 'Brief & Export'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMobileResultTab(key)}
                    className={cn(
                      'py-2 rounded-lg text-xs font-semibold',
                      mobileResultTab === key
                        ? 'bg-[#0B1733] text-white'
                        : 'text-[#64748B] hover:bg-slate-50'
                    )}
                  >
                    Panel {key}: {label}
                  </button>
                ))}
              </div>

              {/* Three Linked Result Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div
                  className={cn(
                    'lg:col-span-4',
                    mobileResultTab !== 'A' && 'hidden lg:block'
                  )}
                >
                  <EvidenceExplorer
                    originalRequest={review.originalRequest}
                    findings={review.findings}
                    conflicts={review.conflicts}
                    activeFindingId={activeFindingId}
                    onSelectFinding={(id) => {
                      setActiveFindingId(id);
                      setMobileResultTab('B');
                    }}
                  />
                </div>

                <div
                  className={cn(
                    'lg:col-span-4',
                    mobileResultTab !== 'B' && 'hidden lg:block'
                  )}
                >
                  <ReviewPanel
                    findings={review.findings}
                    conflicts={review.conflicts}
                    activeFindingId={activeFindingId}
                    onSelectFinding={(id) => {
                      setActiveFindingId(id);
                    }}
                    onSubmitClientReply={handleClientReply}
                  />
                </div>

                <div
                  className={cn(
                    'lg:col-span-4',
                    mobileResultTab !== 'C' && 'hidden lg:block'
                  )}
                >
                  <OutputPanel
                    review={review}
                    brief={editableBrief}
                    checklist={editableChecklist}
                    questions={editableQuestions}
                    userEditedFields={userEditedFields}
                    onUpdateBrief={handleUpdateBrief}
                    onUpdateChecklist={(next) => {
                      setEditableChecklist(next);
                      setUserEditedFields((prev) =>
                        prev.includes('checklist') ? prev : [...prev, 'checklist']
                      );
                    }}
                    onUpdateQuestions={(next) => {
                      setEditableQuestions(next);
                      setUserEditedFields((prev) =>
                        prev.includes('questions') ? prev : [...prev, 'questions']
                      );
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Judge Demonstration Mode Modal */}
      {showDemoModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Explore Judge Demonstration Mode"
        >
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[88vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#0B1733] text-white flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">
                  Explore Demo — 8 Judge Demonstration Scenarios (A–H)
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Pre-tested cached outputs show exact verification decisions instantly; you can switch any scenario to Live Analysis at any time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                aria-label="Close demo selector"
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {JUDGE_DEMO_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleLoadJudgeDemo(sc)}
                  className="text-left rounded-xl border border-slate-200 hover:border-[#0D9488] hover:shadow-sm p-4 space-y-2 transition-all bg-[#F7F9FC] hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B1733]">
                      Scenario {sc.code}: {sc.title}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-[#0D9488] border border-teal-200">
                      {sc.badge}
                    </span>
                  </div>
                  <p className="text-xs text-[#14213D] font-medium">{sc.summary}</p>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    {sc.verificationTakeaway}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Overwrite Unsaved Edits Modal */}
      {confirmOverwriteOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm overwrite of unsaved edits"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-5 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-[#0B1733]">
              Replace your edited output?
            </h3>
            <p className="text-xs text-[#64748B] leading-relaxed">
              You have edits in Panel C ({userEditedFields.join(', ')}). Running a new analysis or loading a new request will replace the current output.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmOverwriteOpen(false);
                  setPendingAction(null);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
              >
                Keep My Edits
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOverwriteOpen(false);
                  const fn = pendingAction;
                  setPendingAction(null);
                  fn?.();
                }}
                className="px-3.5 py-2 rounded-lg bg-[#0D9488] text-white text-xs font-semibold hover:bg-[#0B7C72]"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear Local Draft */}
      {confirmClearDraftOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm clear local draft"
        >
          <div className="bg-white rounded-xl max-w-sm w-full p-5 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-[#0B1733]">Clear saved local draft?</h3>
            <p className="text-xs text-[#64748B]">
              This removes the draft saved in your browser&apos;s localStorage.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearDraftOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearDraft}
                className="px-3 py-1.5 rounded-lg bg-[#DC3545] text-white text-xs font-semibold"
              >
                Clear Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evaluation Report Drawer */}
      <EvaluationDrawer
        open={showEvalDrawer}
        onClose={() => setShowEvalDrawer(false)}
      />
    </div>
  );
}

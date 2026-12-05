'use client';

import React, { useState } from 'react';
import {
  FileText,
  CheckSquare,
  MessageSquare,
  Copy,
  Check,
  Download,
  FileDown,
  Plus,
  Trash2,
  Pencil,
} from 'lucide-react';
import type {
  ChecklistItem,
  ClientQuestion,
  ProjectBriefData,
  ReviewResponse,
} from '@/lib/validation/schemas';
import { formatClientMessage } from '@/lib/analysis/question-generator';
import { buildBriefMarkdown, exportBriefAsPdf } from '@/lib/generation/export';
import { cn } from '@/lib/utils';

interface OutputPanelProps {
  review: ReviewResponse;
  brief: ProjectBriefData;
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
  userEditedFields: string[];
  onUpdateBrief: (field: keyof ProjectBriefData, value: string | string[]) => void;
  onUpdateChecklist: (next: ChecklistItem[]) => void;
  onUpdateQuestions: (next: ClientQuestion[]) => void;
}

type OutputTab = 'brief' | 'checklist' | 'questions';

export function OutputPanel({
  review,
  brief,
  checklist,
  questions,
  userEditedFields,
  onUpdateBrief,
  onUpdateChecklist,
  onUpdateQuestions,
}: OutputPanelProps) {
  const [activeTab, setActiveTab] = useState<OutputTab>('brief');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [newChecklistCat, setNewChecklistCat] = useState<'confirmed' | 'blocked'>('confirmed');

  const copyText = async (text: string, id: string) => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      setCopyError('Clipboard access was blocked by your browser. Please select and copy manually.');
    }
  };

  const handleDownloadMarkdown = () => {
    setExportError(null);
    try {
      const md = buildBriefMarkdown({
        review,
        brief,
        checklist,
        questions,
        userEditedFields,
      });
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'briefready-project-brief.md';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError('Failed to download Markdown file.');
    }
  };

  const handleDownloadPdf = async () => {
    setExportError(null);
    try {
      await exportBriefAsPdf({
        review,
        brief,
        checklist,
        questions,
        userEditedFields,
      });
    } catch {
      setExportError('Failed to generate PDF export.');
    }
  };

  const confirmedChecklist = checklist.filter((c) => c.category === 'confirmed');
  const blockedChecklist = checklist.filter((c) => c.category === 'blocked');
  const visibleQuestions = showAllQuestions ? questions : questions.slice(0, 8);

  return (
    <section
      aria-label="Editable Output Panel"
      className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-full"
    >
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#0B1733]">
            Panel C · Editable Output
          </h2>
          <p className="text-xs text-[#64748B]">
            Edits update presentation text only — verified evidence remains intact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              copyText(
                buildBriefMarkdown({
                  review,
                  brief,
                  checklist,
                  questions,
                  userEditedFields,
                }),
                'copy-all'
              )
            }
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-[#14213D]"
          >
            {copiedId === 'copy-all' ? (
              <Check className="w-3.5 h-3.5 text-[#138A62]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Copy All
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-[#14213D]"
          >
            <Download className="w-3.5 h-3.5" />
            .md
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-md bg-[#0B1733] hover:bg-[#14213D] text-white"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF
          </button>
        </div>
      </div>

      {(copyError || exportError) && (
        <div className="mx-4 mt-2 rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
          {copyError || exportError}
        </div>
      )}

      {/* Tabs */}
      <div
        className="px-4 pt-2 border-b border-slate-200 flex gap-1"
        role="tablist"
        aria-label="Output sections"
      >
        <TabButton
          active={activeTab === 'brief'}
          onClick={() => setActiveTab('brief')}
          icon={<FileText className="w-3.5 h-3.5" />}
          label="Project Brief"
        />
        <TabButton
          active={activeTab === 'checklist'}
          onClick={() => setActiveTab('checklist')}
          icon={<CheckSquare className="w-3.5 h-3.5" />}
          label={`Checklist (${checklist.length})`}
        />
        <TabButton
          active={activeTab === 'questions'}
          onClick={() => setActiveTab('questions')}
          icon={<MessageSquare className="w-3.5 h-3.5" />}
          label={`Questions (${questions.length})`}
        />
      </div>

      <div className="p-4 flex-1 overflow-y-auto max-h-[540px] space-y-4">
        {activeTab === 'brief' && (
          <div className="space-y-4 text-xs">
            <EditableTextField
              label="Project Title"
              value={brief.projectTitle}
              isEdited={userEditedFields.includes('projectTitle')}
              onChange={(v) => onUpdateBrief('projectTitle', v)}
              onCopy={() => copyText(brief.projectTitle, 'brief-title')}
              copied={copiedId === 'brief-title'}
            />

            <EditableTextField
              label="Project Overview"
              value={brief.overview}
              multiline
              isEdited={userEditedFields.includes('overview')}
              onChange={(v) => onUpdateBrief('overview', v)}
              onCopy={() => copyText(brief.overview, 'brief-overview')}
              copied={copiedId === 'brief-overview'}
            />

            <EditableListField
              label="Confirmed Deliverables"
              items={brief.confirmedDeliverables}
              emptyText="To be confirmed."
              isEdited={userEditedFields.includes('confirmedDeliverables')}
              onChange={(items) => onUpdateBrief('confirmedDeliverables', items)}
            />

            {brief.explicitlyExcluded.length > 0 && (
              <div className="rounded-lg bg-emerald-50/50 border border-emerald-200 p-3 space-y-1.5">
                <div className="font-semibold text-[#0F6E4E]">
                  Explicitly Excluded (Out of Scope)
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[#14213D]">
                  {brief.explicitlyExcluded.map((ex, i) => (
                    <li key={i}>{ex}</li>
                  ))}
                </ul>
              </div>
            )}

            <EditableListField
              label="Confirmed Features & Pages"
              items={brief.confirmedFeatures}
              emptyText="To be confirmed."
              isEdited={userEditedFields.includes('confirmedFeatures')}
              onChange={(items) => onUpdateBrief('confirmedFeatures', items)}
            />

            <EditableTextField
              label="Content Details"
              value={brief.confirmedContentDetails}
              isEdited={userEditedFields.includes('confirmedContentDetails')}
              onChange={(v) => onUpdateBrief('confirmedContentDetails', v)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <EditableTextField
                label="Timeline"
                value={brief.confirmedTimeline}
                isEdited={userEditedFields.includes('confirmedTimeline')}
                onChange={(v) => onUpdateBrief('confirmedTimeline', v)}
              />
              <EditableTextField
                label="Budget"
                value={brief.confirmedBudget}
                isEdited={userEditedFields.includes('confirmedBudget')}
                onChange={(v) => onUpdateBrief('confirmedBudget', v)}
              />
            </div>

            <EditableTextField
              label="Technical, Design & Hosting"
              value={brief.confirmedTechnicalRequirements}
              multiline
              isEdited={userEditedFields.includes('confirmedTechnicalRequirements')}
              onChange={(v) => onUpdateBrief('confirmedTechnicalRequirements', v)}
            />

            <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-3 space-y-1.5">
              <div className="font-semibold text-[#92400E]">
                Unresolved Decisions ({brief.unresolvedDecisions.length})
              </div>
              {brief.unresolvedDecisions.length === 0 ? (
                <p className="text-[#92400E]">No unresolved decisions.</p>
              ) : (
                <ul className="list-disc pl-4 space-y-1 text-[#78350F]">
                  {brief.unresolvedDecisions.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg bg-slate-100 border border-slate-200 px-3 py-2 text-[11px] font-medium text-[#0B1733]">
              <strong>Assumptions Policy:</strong> {brief.assumptionsPolicy}
            </div>
          </div>
        )}

        {activeTab === 'checklist' && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <h3 className="font-semibold text-[#138A62] uppercase tracking-wider text-[11px]">
                A. Confirmed Deliverables ({confirmedChecklist.length})
              </h3>
              {confirmedChecklist.length === 0 ? (
                <p className="text-[#64748B] bg-slate-50 p-3 rounded-lg border border-slate-200">
                  No confirmed deliverables yet. Unclear items are listed in Blocked below.
                </p>
              ) : (
                confirmedChecklist.map((item) => (
                  <ChecklistRow
                    key={item.id}
                    item={item}
                    onToggle={() =>
                      onUpdateChecklist(
                        checklist.map((c) =>
                          c.id === item.id ? { ...c, completed: !c.completed } : c
                        )
                      )
                    }
                    onEdit={(text) =>
                      onUpdateChecklist(
                        checklist.map((c) =>
                          c.id === item.id ? { ...c, text, userEdited: true } : c
                        )
                      )
                    }
                    onDelete={() =>
                      onUpdateChecklist(checklist.filter((c) => c.id !== item.id))
                    }
                  />
                ))
              )}
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-[#DC3545] uppercase tracking-wider text-[11px]">
                B. Blocked Until Client Answers ({blockedChecklist.length})
              </h3>
              {blockedChecklist.length === 0 ? (
                <p className="text-[#64748B] bg-slate-50 p-3 rounded-lg border border-slate-200">
                  No Priority 1 blockers open.
                </p>
              ) : (
                blockedChecklist.map((item) => (
                  <ChecklistRow
                    key={item.id}
                    item={item}
                    onToggle={() =>
                      onUpdateChecklist(
                        checklist.map((c) =>
                          c.id === item.id ? { ...c, completed: !c.completed } : c
                        )
                      )
                    }
                    onEdit={(text) =>
                      onUpdateChecklist(
                        checklist.map((c) =>
                          c.id === item.id ? { ...c, text, userEdited: true } : c
                        )
                      )
                    }
                    onDelete={() =>
                      onUpdateChecklist(checklist.filter((c) => c.id !== item.id))
                    }
                  />
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
              <select
                value={newChecklistCat}
                onChange={(e) =>
                  setNewChecklistCat(e.target.value as 'confirmed' | 'blocked')
                }
                aria-label="Checklist category"
                className="rounded-md border border-slate-300 px-2 py-1.5 text-xs bg-white"
              >
                <option value="confirmed">Confirmed</option>
                <option value="blocked">Blocked</option>
              </select>
              <input
                type="text"
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                aria-label="Add custom checklist item"
                placeholder="Add custom checklist item..."
                className="flex-1 min-w-[160px] rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newChecklistText.trim()) return;
                  onUpdateChecklist([
                    ...checklist,
                    {
                      id: `chk-user-${Date.now()}`,
                      text: newChecklistText.trim(),
                      category: newChecklistCat,
                      dimension: 'Deliverables',
                      evidenceQuote: null,
                      completed: false,
                      userEdited: true,
                    },
                  ]);
                  setNewChecklistText('');
                }}
                className="inline-flex items-center gap-1 rounded-md bg-[#0D9488] text-white px-3 py-1.5 text-xs font-medium hover:bg-[#0B7C72]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
        )}

        {activeTab === 'questions' && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F7F9FC] rounded-lg p-2.5 border border-slate-200">
              <span className="text-[#14213D] font-medium">
                Prioritised questions (P1 blocks start · P2 affects scope · P3 polish)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      questions
                        .map((q, i) => `${i + 1}. [${q.priority}] ${q.question}`)
                        .join('\n'),
                      'copy-all-q'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 font-medium"
                >
                  {copiedId === 'copy-all-q' ? (
                    <Check className="w-3 h-3 text-[#138A62]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  Copy All Questions
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyText(formatClientMessage(questions), 'copy-client-msg')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0D9488] text-white hover:bg-[#0B7C72] font-medium"
                >
                  {copiedId === 'copy-client-msg' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  Copy Client Message
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {visibleQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-lg border border-slate-200 p-3 space-y-2 bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded font-bold text-[11px]',
                          q.priority === 'P1'
                            ? 'bg-red-100 text-red-800'
                            : q.priority === 'P2'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-700'
                        )}
                      >
                        {q.priority}
                      </span>
                      <span className="font-semibold text-[#0B1733]">
                        {q.dimension}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(q.question, q.id)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#0D9488] hover:underline"
                    >
                      {copiedId === q.id ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      Copy
                    </button>
                  </div>

                  <input
                    type="text"
                    aria-label={`Edit question ${idx + 1}`}
                    value={q.question}
                    onChange={(e) =>
                      onUpdateQuestions(
                        questions.map((item) =>
                          item.id === q.id
                            ? { ...item, question: e.target.value }
                            : item
                        )
                      )
                    }
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#14213D] focus:border-[#0D9488] focus:outline-none"
                  />

                  <div className="text-[11px] text-[#64748B] flex flex-wrap gap-x-3 gap-y-1">
                    <span>Reason: {q.reason}</span>
                    {q.relatedEvidence && (
                      <span>Evidence: &ldquo;{q.relatedEvidence}&rdquo;</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {questions.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllQuestions((p) => !p)}
                className="w-full py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B1733] hover:bg-slate-50"
              >
                {showAllQuestions
                  ? 'Show top 8 priority questions'
                  : `Show all ${questions.length} questions`}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors',
        active
          ? 'border-[#0D9488] text-[#0B1733]'
          : 'border-transparent text-[#64748B] hover:text-[#14213D]'
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function EditableTextField({
  label,
  value,
  multiline = false,
  isEdited = false,
  onChange,
  onCopy,
  copied,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  isEdited?: boolean;
  onChange: (val: string) => void;
  onCopy?: () => void;
  copied?: boolean;
}) {
  const inputId = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <label htmlFor={inputId} className="font-semibold text-[#0B1733]">{label}</label>
          {isEdited && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
              <Pencil className="w-2.5 h-2.5" />
              User edit (not verified quote)
            </span>
          )}
        </div>
        {onCopy && (
          <button
            type="button"
            onClick={onCopy}
            className="text-[11px] text-[#0D9488] hover:underline inline-flex items-center gap-1"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            Copy
          </button>
        )}
      </div>
      {multiline ? (
        <textarea
          id={inputId}
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#14213D] focus:border-[#0D9488] focus:outline-none"
        />
      ) : (
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#14213D] focus:border-[#0D9488] focus:outline-none"
        />
      )}
    </div>
  );
}

function EditableListField({
  label,
  items,
  emptyText,
  isEdited,
  onChange,
}: {
  label: string;
  items: string[];
  emptyText: string;
  isEdited?: boolean;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState('');

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <span className="font-semibold text-[#0B1733]">{label}</span>
        {isEdited && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
            <Pencil className="w-2.5 h-2.5" />
            User edit
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-[#64748B] italic bg-slate-50 rounded px-3 py-2 border border-slate-200">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-1.5">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                type="text"
                value={item}
                aria-label={`${label} item ${idx + 1}`}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = e.target.value;
                  onChange(next);
                }}
                className="flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-[#14213D]"
              />
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                aria-label="Remove item"
                className="p-1.5 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-1.5">
        <input
          type="text"
          value={draft}
          aria-label={`Add to ${label.toLowerCase()}`}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Add to ${label.toLowerCase()}...`}
          className="flex-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (!draft.trim()) return;
            onChange([...items, draft.trim()]);
            setDraft('');
          }}
          className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-xs font-medium"
        >
          Add
        </button>
      </div>
    </div>
  );
}

function ChecklistRow({
  item,
  onToggle,
  onEdit,
  onDelete,
}: {
  item: ChecklistItem;
  onToggle: () => void;
  onEdit: (val: string) => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5 bg-white">
      <input
        type="checkbox"
        checked={item.completed}
        onChange={onToggle}
        aria-label={`Mark "${item.text}" complete`}
        className="mt-1 h-4 w-4 accent-[#0D9488] rounded"
      />
      <div className="flex-1 space-y-1">
        <input
          type="text"
          value={item.text}
          aria-label={`Edit checklist item: ${item.text}`}
          onChange={(e) => onEdit(e.target.value)}
          className={cn(
            'w-full bg-transparent text-xs focus:outline-none focus:bg-slate-50 rounded px-1 py-0.5',
            item.completed && 'line-through text-slate-400'
          )}
        />
        <div className="flex flex-wrap items-center gap-2 px-1 text-[10px] text-[#64748B]">
          <span>{item.dimension}</span>
          {item.evidenceQuote && <span>Evidence: &ldquo;{item.evidenceQuote}&rdquo;</span>}
          {item.userEdited && (
            <span className="text-blue-700 font-medium">User edited</span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete checklist item"
        className="p-1 text-slate-400 hover:text-red-600"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

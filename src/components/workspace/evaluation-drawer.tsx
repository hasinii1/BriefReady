'use client';

import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  CheckCircle2,
  XCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  runEvaluationSuite,
  type EvaluationSummaryReport,
} from '@/lib/eval/runner';

interface EvaluationDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function EvaluationDrawer({ open, onClose }: EvaluationDrawerProps) {
  const [report, setReport] = useState<EvaluationSummaryReport | null>(null);
  const [running, setRunning] = useState(false);

  const executeEval = async () => {
    setRunning(true);
    try {
      const res = await runEvaluationSuite();
      setReport(res);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (open && !report && !running) {
      void executeEval();
    }
  }, [open, report, running]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Impact and Evaluation Dashboard"
    >
      <div className="bg-white rounded-xl max-w-4xl w-full max-h-[88vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0B1733] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-5 h-5 text-[#14B8A6]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold">
                Impact & Evaluation Report (26 Reproducible Fixtures)
              </h2>
              <p className="text-xs text-slate-300">
                Runs deterministic verification, negation, conflict, security & gap checks in real time.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={executeEval}
              disabled={running}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0B7C72] text-white disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
              {running ? 'Running...' : 'Rerun Suite'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close evaluation dashboard"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {!report ? (
            <div className="py-12 text-center text-sm text-[#64748B]">
              Executing 26 deterministic evaluation fixtures...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatBox
                  label="Passed Fixtures"
                  value={`${report.passedCases} / ${report.totalCases}`}
                  tone={report.failedCases === 0 ? 'good' : 'bad'}
                />
                <StatBox
                  label="False-Confirmed Count"
                  value={String(report.totalFalseConfirmed)}
                  tone={report.totalFalseConfirmed === 0 ? 'good' : 'bad'}
                />
                <StatBox
                  label="Quote Verification"
                  value={`${report.totalVerifiedQuotes} / ${report.totalProposedQuotes}`}
                  tone="good"
                />
                <StatBox
                  label="Negation & Conflicts"
                  value={`${report.negationPassed}/${report.negationTotal} neg · ${report.conflictPassed}/${report.conflictTotal} conf`}
                  tone="neutral"
                />
              </div>

              <div className="text-xs text-[#64748B] bg-[#F7F9FC] border border-slate-200 rounded-lg p-3">
                <strong>Measured Output:</strong> {report.totalUnsupportedConcreteValues} unsupported concrete values blocked ·{' '}
                {report.totalDuplicateQuestions} duplicate questions · Executed at{' '}
                {new Date(report.executedAt).toLocaleTimeString()}. This dashboard runs client-side deterministic pipeline verification without exposing server execution.
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Fixture</th>
                      <th className="py-2.5 px-3 font-semibold">Category</th>
                      <th className="py-2.5 px-3 font-semibold">Quotes</th>
                      <th className="py-2.5 px-3 font-semibold">Conflicts</th>
                      <th className="py-2.5 px-3 font-semibold">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {report.results.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-medium text-[#14213D]">
                          {r.id}: {r.title}
                          {r.failures.length > 0 && (
                            <div className="text-[11px] text-red-600 mt-0.5">
                              {r.failures.join(' | ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 capitalize text-[#64748B]">{r.category}</td>
                        <td className="py-2 px-3 text-[#14213D]">
                          {r.verifiedQuotes}/{r.totalQuotes}
                        </td>
                        <td className="py-2 px-3 text-[#14213D]">{r.conflictsDetected}</td>
                        <td className="py-2 px-3">
                          {r.passed ? (
                            <span className="inline-flex items-center gap-1 text-[#138A62] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Pass
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#DC3545] font-semibold">
                              <XCircle className="w-3.5 h-3.5" />
                              Fail
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'good' | 'bad' | 'neutral';
}) {
  const color =
    tone === 'good'
      ? 'text-[#138A62]'
      : tone === 'bad'
        ? 'text-[#DC3545]'
        : 'text-[#0B1733]';

  return (
    <div className="rounded-lg border border-slate-200 bg-[#F7F9FC] p-3">
      <div className={`text-base font-bold ${color}`}>{value}</div>
      <div className="text-[11px] text-[#64748B] mt-0.5">{label}</div>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/ui/brand-logo';

export function Footer() {
  const githubUrl = process.env.NEXT_PUBLIC_GITHUB_URL?.trim();

  return (
    <footer className="bg-[#0B1733] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <BrandLogo invert />
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              From a vague client message to a brief you can trust.
            </p>
            <p className="text-xs text-slate-400">
              BriefReady protects the boundary between what the client said and what the developer assumed.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Product
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/app" className="hover:text-white transition-colors">
                  BriefReady Workspace
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-white transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-white transition-colors">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/#demo" className="hover:text-white transition-colors">
                  Interactive Demo
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Trust & Team
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About BriefReady
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              {githubUrl && (
                <li>
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    GitHub Repository
                  </a>
                </li>
              )}
              <li className="pt-2 text-xs text-slate-400">
                Built by <span className="text-white font-medium">Cognitive Crew</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>AI proposes. Code verifies. The user decides.</p>
          <p>No server-side request history stored. Drafts saved locally in your browser.</p>
        </div>
      </div>
    </footer>
  );
}

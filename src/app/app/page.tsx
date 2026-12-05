import React from 'react';
import { BriefReadyWorkspace } from '@/components/workspace/briefready-workspace';

export const metadata = {
  title: 'BriefReady Workspace — Requirement Analysis',
  description:
    'Analyze client project requests, verify exact evidence quotes, detect missing dimensions and conflicts, and export editable project briefs.',
};

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const params = await searchParams;
  return <BriefReadyWorkspace initialDemoId={params.demo} />;
}

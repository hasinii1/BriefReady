import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import axe from 'axe-core';
import { BriefReadyWorkspace } from '@/components/workspace/briefready-workspace';
import { JUDGE_DEMO_SCENARIOS } from '@/lib/demo/examples';

describe('BriefReady UI & Accessibility', () => {
  it('renders workspace directly and loads a cached Judge Demo without API calls', async () => {
    const { container } = render(
      <BriefReadyWorkspace initialDemoId={JUDGE_DEMO_SCENARIOS[0].id} />
    );

    expect(screen.getByText('Requirement Analysis')).toBeInTheDocument();
    expect(
      screen.getByText(/BriefReady does not maintain a server-side history/i)
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Cached Judge Demonstration Mode/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Panel A · Original Request/i)).toBeInTheDocument();
    expect(screen.getByText(/Panel B · Requirement Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Panel C · Editable Output/i)).toBeInTheDocument();

    // Verify editing Project Brief marks field as User edit while keeping Panel A read-only
    const titleInput = screen.getByDisplayValue(/Website — Verified Project Brief/i);
    fireEvent.change(titleInput, { target: { value: 'Custom Client Brief Title' } });
    expect(screen.getByText(/User edit \(not verified quote\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Read-only evidence/i)).toBeInTheDocument();

    // Run axe accessibility check
    const results = await axe.run(container, {
      rules: {
        // jsdom does not compute visual color contrast CSS variables accurately
        'color-contrast': { enabled: false },
      },
    });
    const seriousOrCritical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(seriousOrCritical).toHaveLength(0);
  });
});

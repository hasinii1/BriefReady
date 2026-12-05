import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Ban,
  UserCheck,
} from 'lucide-react';
import type { DecisionType, FindingStatus } from '@/lib/validation/schemas';
import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: FindingStatus;
  decisionType?: DecisionType;
  className?: string;
}

export function StatusBadge({
  status,
  decisionType,
  className,
}: StatusBadgeProps) {
  if (status === 'confirmed' && decisionType === 'explicitly_excluded') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-[#0F6E4E] border border-emerald-200',
          className
        )}
      >
        <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>CONFIRMED · EXCLUDED</span>
      </span>
    );
  }

  if (status === 'confirmed' && decisionType === 'existing_responsibility') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-[#0D746B] border border-teal-200',
          className
        )}
      >
        <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>CONFIRMED · CLIENT OWNS</span>
      </span>
    );
  }

  if (status === 'confirmed') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#138A62] border border-[#A7F3D0]',
          className
        )}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>CONFIRMED</span>
      </span>
    );
  }

  if (status === 'unclear') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]',
          className
        )}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>UNCLEAR</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#DC3545] border border-[#FECACA]',
        className
      )}
    >
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>MISSING</span>
    </span>
  );
}

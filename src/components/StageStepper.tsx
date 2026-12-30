import React from 'react';
import {
  CheckCircle2,
  Lock,
  Clock,
  Eye,
  XCircle,
  FileText,
  ChevronRight,
} from 'lucide-react';
import type { ConstructionSection, StageStatus } from '../types/layerlock';

interface StageStepperProps {
  section: ConstructionSection;
  compact?: boolean;
  onSelectStep?: (stepKey: 'bedding' | 'pipe_laying' | 'backfill' | 'final_verification') => void;
}

function getStepVisual(status: StageStatus) {
  switch (status) {
    case 'Approved':
      return {
        node: 'bg-[#156E4F] text-white border-[#156E4F]',
        text: 'text-[#156E4F]',
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      };
    case 'Rejected':
      return {
        node: 'bg-[#FDF2F2] text-[#B42318] border-[#B42318]',
        text: 'text-[#B42318]',
        icon: <XCircle className="w-3.5 h-3.5" />,
      };
    case 'Under Review':
      return {
        node: 'bg-[#EBF2F2] text-[#0F5257] border-[#0F5257]',
        text: 'text-[#0F5257]',
        icon: <Eye className="w-3.5 h-3.5" />,
      };
    case 'Submitted':
      return {
        node: 'bg-[#EBF2F2] text-[#0F5257] border-[#0F5257]',
        text: 'text-[#0F5257]',
        icon: <FileText className="w-3.5 h-3.5" />,
      };
    case 'Pending':
      return {
        node: 'bg-[#FDF6E2] text-[#9A6700] border-[#C88A0E]',
        text: 'text-[#9A6700]',
        icon: <Clock className="w-3.5 h-3.5" />,
      };
    default:
      return {
        node: 'bg-[#F2EFE7] text-[#687377] border-[#D5CFC2]',
        text: 'text-[#687377]',
        icon: <Lock className="w-3 h-3" />,
      };
  }
}

export const StageStepper: React.FC<StageStepperProps> = ({
  section,
  compact = false,
  onSelectStep,
}) => {
  const pipeApprovalStatus: StageStatus =
    section.stages.pipe_laying.status === 'Approved'
      ? 'Approved'
      : section.stages.pipe_laying.status === 'Under Review' ||
          section.stages.pipe_laying.status === 'Submitted'
        ? 'Under Review'
        : section.stages.pipe_laying.status === 'Rejected'
          ? 'Rejected'
          : 'Locked';

  const steps: Array<{
    key: string;
    label: string;
    status: StageStatus;
    target?: 'bedding' | 'pipe_laying' | 'backfill' | 'final_verification';
  }> = [
    { key: 'reg', label: 'Registration', status: 'Approved' },
    { key: 'bed', label: 'Bedding', status: section.stages.bedding.status, target: 'bedding' },
    { key: 'pip', label: 'Pipe Laying', status: section.stages.pipe_laying.status, target: 'pipe_laying' },
    { key: 'eng', label: 'Engineer Approval', status: pipeApprovalStatus, target: 'pipe_laying' },
    { key: 'bf', label: 'Backfill', status: section.stages.backfill.status, target: 'backfill' },
    {
      key: 'fin',
      label: 'Final Verification',
      status: section.stages.final_verification.status,
      target: 'final_verification',
    },
  ];

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className={`flex items-center ${compact ? 'gap-1.5 min-w-[640px]' : 'gap-2 min-w-[760px]'}`}>
        {steps.map((step, idx) => {
          const vis = getStepVisual(step.status);
          const clickable = Boolean(step.target && onSelectStep);
          return (
            <React.Fragment key={step.key}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => step.target && onSelectStep?.(step.target)}
                className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${
                  clickable ? 'hover:bg-[#F8F6F1] cursor-pointer' : 'cursor-default'
                } border-[#E5E0D5] bg-white shrink-0`}
              >
                <span
                  className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${vis.node}`}
                >
                  {vis.icon}
                </span>
                <div className="leading-tight">
                  <div className="text-[11px] font-semibold text-[#1C2224] whitespace-nowrap">
                    {step.label}
                  </div>
                  <div className={`text-[10px] font-medium whitespace-nowrap ${vis.text}`}>
                    {step.status}
                  </div>
                </div>
              </button>
              {idx < steps.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5 text-[#B8B0A0] shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

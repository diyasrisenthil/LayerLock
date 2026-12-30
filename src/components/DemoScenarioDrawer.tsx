import React from 'react';
import {
  Play,
  RotateCcw,
  X,
  CheckCircle2,
  Copy,
  MapPinOff,
  FileWarning,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import type { DemoScenarioId } from '../types/layerlock';

interface DemoScenarioDrawerProps {
  open: boolean;
  onClose: () => void;
  activeScenario?: DemoScenarioId | null;
  onRunScenario: (scenario: DemoScenarioId) => void;
  onResetDemo: () => void;
}

const SCENARIOS: Array<{
  id: DemoScenarioId;
  num: string;
  title: string;
  description: string;
  expected: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'scenario_1_success',
    num: '01',
    title: 'Successful evidence submission',
    description:
      'Loads clean bedding evidence for SEC-A003 with matching QR, fresh challenge code, in-zone GPS, and 10 cm thickness.',
    expected: 'Passes all checks and routes to Engineer Approvals.',
    icon: CheckCircle2,
  },
  {
    id: 'scenario_2_duplicate',
    num: '02',
    title: 'Reused photograph submission',
    description:
      'Submits an identical photograph already recorded under SEC-A001 Bedding to trigger SHA-256 and perceptual dHash matching.',
    expected: 'Duplicate detection flags 100% match warning.',
    icon: Copy,
  },
  {
    id: 'scenario_3_location',
    num: '03',
    title: 'Wrong location coordinates',
    description:
      'Simulates GPS coordinates roughly 150 m outside the registered 50 m corridor for Project LL-2027-001.',
    expected: 'Location verification raises out-of-zone warning.',
    icon: MapPinOff,
  },
  {
    id: 'scenario_4_missing',
    num: '04',
    title: 'Missing measurement field',
    description:
      'Opens Evidence Submission with required measurement omitted and triggers validation.',
    expected: 'Completeness check blocks submission.',
    icon: FileWarning,
  },
  {
    id: 'scenario_5_stage_lock',
    num: '05',
    title: 'Backfill approval before pipe laying',
    description:
      'Jumps to SEC-A001 and attempts to unlock or approve Backfill while Pipe Laying is still Under Review.',
    expected: 'Stage locking blocks the action.',
    icon: Lock,
  },
  {
    id: 'scenario_6_tamper',
    num: '06',
    title: 'Modify an approved record',
    description:
      'Opens Authority Audit Tamper Lab for approved record SEC-A004 and alters a stored measurement value.',
    expected: 'Recalculated SHA-256 differs — tampering detected.',
    icon: ShieldAlert,
  },
];

export const DemoScenarioDrawer: React.FC<DemoScenarioDrawerProps> = ({
  open,
  onClose,
  activeScenario,
  onRunScenario,
  onResetDemo,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1C2224]/40">
      <div className="w-full max-w-md bg-[#F8F6F1] h-full border-l border-[#E5E0D5] flex flex-col">
        <div className="px-6 py-4 bg-white border-b border-[#E5E0D5] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1C2224]">
              Interactive Demo Mode
            </h2>
            <p className="text-xs text-[#525C60] mt-0.5">
              Run guided verification and accountability scenarios
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md text-[#525C60] hover:bg-[#F2EFE7] hover:text-[#1C2224] transition-colors cursor-pointer"
            aria-label="Close Demo Mode"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {SCENARIOS.map((sc) => {
            const Icon = sc.icon;
            const isActive = activeScenario === sc.id;
            return (
              <div
                key={sc.id}
                className={`rounded-md border p-4 bg-white transition-colors ${
                  isActive ? 'border-[#0F5257]' : 'border-[#E5E0D5]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#0F5257]">
                        {sc.num}.
                      </span>
                      <Icon className="w-4 h-4 text-[#0D3B3E] shrink-0" />
                      <h3 className="text-sm font-semibold text-[#1C2224] leading-snug">
                        {sc.title}
                      </h3>
                    </div>
                    <p className="text-xs text-[#4A5458] mt-1.5 leading-relaxed">
                      {sc.description}
                    </p>
                    <p className="text-[11px] text-[#687377] mt-1.5">
                      Expected: <span className="font-medium text-[#1C2224]">{sc.expected}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-[#F0ECE3] flex items-center justify-between">
                  <span className="text-[11px] text-[#687377]">
                    {isActive ? 'Last executed' : 'Ready'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRunScenario(sc.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-[#0D3B3E] text-white hover:bg-[#136268] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3 h-3" />
                    Run Scenario
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-4 bg-white border-t border-[#E5E0D5] flex items-center justify-between gap-3">
          <span className="text-xs text-[#525C60]">Restore original preloaded dataset</span>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-medium border border-[#D5CFC2] bg-[#F8F6F1] text-[#1C2224] hover:bg-[#EBE6DB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo
          </button>
        </div>
      </div>
    </div>
  );
};

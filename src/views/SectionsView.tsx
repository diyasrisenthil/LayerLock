import React, { useEffect, useState } from 'react';
import {
  Lock,
  Clock,
  Camera,
  ClipboardCheck,
  ShieldAlert,
  CheckCircle2,
  MapPin,
  FastForward,
} from 'lucide-react';
import {
  STAGE_LABELS,
  type LayerLockState,
  type StageKey,
  type UserRole,
} from '../types/layerlock';
import { StageStepper } from '../components/StageStepper';
import { StatusText } from '../components/StatusText';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import { formatCountdown, formatTimestamp } from '../utils/crypto';

interface SectionsViewProps {
  state: LayerLockState;
  role: UserRole;
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
  onStartSubmission: (sectionId: string, stage: StageKey) => void;
  onOpenApprovals: (submissionId?: string) => void;
  onAttemptLockedBackfill: (sectionId: string) => void;
  onFastForwardHold: (sectionId: string) => void;
  onSelectRandomInspection: (sectionId: string) => void;
}

export const SectionsView: React.FC<SectionsViewProps> = ({
  state,
  role,
  selectedSectionId,
  onSelectSection,
  onStartSubmission,
  onOpenApprovals,
  onAttemptLockedBackfill,
  onFastForwardHold,
  onSelectRandomInspection,
}) => {
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const section =
    state.sections.find((s) => s.id === selectedSectionId) || state.sections[0];
  const project = state.projects.find((p) => p.id === section?.projectId);

  if (!section || !project) {
    return (
      <div className="bg-white border border-[#E5E0D5] rounded-md p-8 text-center text-sm text-[#525C60]">
        No construction sections registered yet.
      </div>
    );
  }

  const holdRemaining =
    section.holdEndsAt && section.holdEndsAt > nowMs ? section.holdEndsAt - nowMs : 0;
  const isHoldActive = holdRemaining > 0 || section.independentInspectionSelected;

  const sectionSubmissions = state.submissions.filter((s) => s.sectionId === section.id);
  const stageCards: Array<{
    key: StageKey;
    title: string;
    detail: string;
    canSubmit: boolean;
    lockMessage?: string;
  }> = [
    {
      key: 'bedding',
      title: 'Stage 1 · Bedding',
      detail: `Submit bedding photograph/video, compacted thickness (≥ ${project.requiredBeddingCm} cm), and checklist.`,
      canSubmit:
        section.stages.bedding.status === 'Pending' ||
        section.stages.bedding.status === 'Rejected',
    },
    {
      key: 'pipe_laying',
      title: 'Stage 2 · Pipe Laying',
      detail: `Calculate Expected cover = Trench depth − Bedding − Pipe OD (target ≥ ${project.requiredCoverDepthCm} cm).`,
      canSubmit:
        section.stages.bedding.status === 'Approved' &&
        (section.stages.pipe_laying.status === 'Pending' ||
          section.stages.pipe_laying.status === 'Rejected'),
      lockMessage:
        section.stages.bedding.status !== 'Approved'
          ? 'Locked until Bedding stage is approved by Site Engineer.'
          : undefined,
    },
    {
      key: 'backfill',
      title: 'Stage 3 · Backfill',
      detail: `After ${project.defaultHoldHours}h post-approval hold, record finished ground level against ${project.benchmarkRefLabel}.`,
      canSubmit:
        section.stages.pipe_laying.status === 'Approved' &&
        !isHoldActive &&
        (section.stages.backfill.status === 'Pending' ||
          section.stages.backfill.status === 'Rejected'),
      lockMessage:
        section.stages.pipe_laying.status !== 'Approved'
          ? 'Locked until Pipe Laying receives Site Engineer approval.'
          : section.independentInspectionSelected
            ? 'Digital backfill approval locked: random independent inspection hold is active.'
            : holdRemaining > 0
              ? `Waiting period active (${formatCountdown(section.holdEndsAt!, nowMs)} remaining).`
              : undefined,
    },
    {
      key: 'final_verification',
      title: 'Stage 4 · Final Verification',
      detail: 'Authority reviews all approvals, rejected attempts, alerts, and simulated ledger hashes.',
      canSubmit: false,
      lockMessage:
        section.stages.backfill.status !== 'Approved'
          ? 'Locked until Backfill stage is approved.'
          : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1C2224]">
            Construction Sections
          </h1>
          <p className="text-sm text-[#525C60] mt-1">
            Digital stage locking ensures no layer can be approved or buried before the prior layer passes inspection.
          </p>
        </div>
      </div>

      {/* Section Selector Strip */}
      <div className="flex flex-wrap gap-2">
        {state.sections.map((sec) => {
          const active = sec.id === section.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => onSelectSection(sec.id)}
              className={`px-3.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0D3B3E] text-white border-[#0D3B3E]'
                  : 'bg-white text-[#1C2224] border-[#E5E0D5] hover:bg-[#F2EFE7]'
              }`}
            >
              <div className="font-mono text-xs font-semibold">{sec.id}</div>
              <div className={`text-[11px] mt-0.5 ${active ? 'text-[#C8DADA]' : 'text-[#687377]'}`}>
                {sec.chainageLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Section Detail & Progression */}
      <div className="bg-white border border-[#E5E0D5] rounded-md p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 pb-5 border-b border-[#EDE9DF]">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#525C60]">
              <span className="font-mono font-semibold text-[#0F5257]">{project.id}</span>
              <span>·</span>
              <span>{project.name}</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#1C2224]">
              {section.id} — {section.locationLabel}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A5458]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0F5257]" />
                <span className="font-mono tabular-nums">
                  {section.lat.toFixed(5)}, {section.lng.toFixed(5)}
                </span>
              </span>
              <span>Chainage: {section.chainageLabel}</span>
              <span>Benchmark: {project.benchmarkRefLabel}</span>
            </div>
            <div className="pt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#525C60]">
              <span>
                Contractor: <span className="text-[#1C2224] font-medium">{project.contractorName}</span>
              </span>
              <span>
                Engineer: <span className="text-[#1C2224] font-medium">{project.engineerName}</span>
              </span>
              <span>
                Cover requirement:{' '}
                <span className="font-mono text-[#1C2224] font-medium tabular-nums">
                  {project.requiredCoverDepthCm} cm
                </span>
              </span>
            </div>
          </div>

          <div className="shrink-0 flex justify-start lg:justify-end">
            <QrCodeDisplay value={section.qrPayload} label={section.id} size={108} />
          </div>
        </div>

        {/* Visual Stage Progression */}
        <div>
          <div className="text-xs font-semibold text-[#4A5458] mb-2.5">
            Stage Progression & Digital Lock Status
          </div>
          <StageStepper
            section={section}
            onSelectStep={(stage) => {
              if (stage === 'final_verification') return;
              const st = section.stages[stage];
              if (st.latestSubmissionId) onOpenApprovals(st.latestSubmissionId);
            }}
          />
        </div>

        {/* Active Inspection Hold / Countdown Banner */}
        {section.stages.pipe_laying.status === 'Approved' && isHoldActive && (
          <div className="rounded-md border border-[#E6C97A] bg-[#FDF6E2] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#9A6700] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-[#5C3D00]">
                  Post-Approval Inspection Waiting Period Active
                </div>
                <div className="text-xs text-[#6B4B00] mt-1 leading-relaxed">
                  {holdRemaining > 0 && section.holdEndsAt ? (
                    <>
                      Remaining countdown:{' '}
                      <span className="font-mono font-bold tabular-nums text-[#1C2224]">
                        {formatCountdown(section.holdEndsAt, nowMs)}
                      </span>
                      {' · '}
                    </>
                  ) : (
                    'Timer elapsed · '
                  )}
                  {section.independentInspectionSelected
                    ? 'Random independent inspection hold is locking digital backfill approval.'
                    : 'Government Authority may select this section for a random spot check.'}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!section.independentInspectionSelected && (
                <button
                  type="button"
                  onClick={() => onSelectRandomInspection(section.id)}
                  className="px-3 py-1.5 rounded text-xs font-medium bg-[#0D3B3E] text-white hover:bg-[#136268] cursor-pointer whitespace-nowrap"
                >
                  Trigger Random Inspection
                </button>
              )}
              <button
                type="button"
                onClick={() => onFastForwardHold(section.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium border border-[#C88A0E] bg-white text-[#5C3D00] hover:bg-[#FAF0D0] cursor-pointer whitespace-nowrap"
              >
                <FastForward className="w-3.5 h-3.5" />
                Complete Hold (Demo)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Stage Action Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {stageCards.map((card) => {
          const st = section.stages[card.key];
          const latestSub = st.latestSubmissionId
            ? state.submissions.find((s) => s.id === st.latestSubmissionId)
            : undefined;

          return (
            <div
              key={card.key}
              className="bg-white border border-[#E5E0D5] rounded-md p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-[#1C2224]">
                    {card.title}
                  </h3>
                  <StatusText status={st.status} />
                </div>
                <p className="text-xs text-[#4A5458] mt-2 leading-relaxed">{card.detail}</p>

                {card.lockMessage && st.status !== 'Approved' && (
                  <div className="mt-3 rounded border border-[#E5E0D5] bg-[#F8F6F1] px-3 py-2 flex items-start gap-2 text-xs text-[#4A5458]">
                    <Lock className="w-3.5 h-3.5 text-[#687377] shrink-0 mt-0.5" />
                    <span>{card.lockMessage}</span>
                  </div>
                )}

                {st.status === 'Rejected' && st.rejectionReason && (
                  <div className="mt-3 rounded border border-[#F3C8C4] bg-[#FDF2F2] px-3 py-2 text-xs text-[#B42318]">
                    <span className="font-semibold">Rejection reason: </span>
                    {st.rejectionReason}
                  </div>
                )}

                {latestSub && (
                  <div className="mt-3 pt-3 border-t border-[#F0ECE3] text-xs text-[#525C60] space-y-1">
                    <div className="flex justify-between">
                      <span>Latest attempt</span>
                      <span className="font-mono text-[#1C2224]">
                        {latestSub.id} (#{latestSub.attemptNumber})
                      </span>
                    </div>
                    {typeof latestSub.measurements.expectedCoverCm === 'number' && (
                      <div className="flex justify-between">
                        <span>Expected cover</span>
                        <span className="font-mono text-[#1C2224] tabular-nums">
                          {latestSub.measurements.expectedCoverCm} cm
                        </span>
                      </div>
                    )}
                    {typeof latestSub.measurements.measuredCoverCm === 'number' && (
                      <div className="flex justify-between">
                        <span>Measured cover</span>
                        <span className="font-mono text-[#156E4F] font-semibold tabular-nums">
                          {latestSub.measurements.measuredCoverCm} cm
                        </span>
                      </div>
                    )}
                    {latestSub.reviewedAt && (
                      <div className="flex justify-between">
                        <span>Reviewed</span>
                        <span className="tabular-nums">{formatTimestamp(latestSub.reviewedAt)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0ECE3]">
                {card.canSubmit && (
                  <button
                    type="button"
                    onClick={() => onStartSubmission(section.id, card.key)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-medium bg-[#0D3B3E] text-white hover:bg-[#136268] cursor-pointer whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {st.status === 'Rejected' ? 'Correct & Resubmit' : `Submit ${STAGE_LABELS[card.key]}`}
                  </button>
                )}

                {latestSub && (
                  <button
                    type="button"
                    onClick={() => onOpenApprovals(latestSub.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium border border-[#D5CFC2] text-[#1C2224] hover:bg-[#F2EFE7] cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    {role === 'engineer' && latestSub.reviewStatus === 'Pending Review'
                      ? 'Review & Decide'
                      : 'View Evidence'}
                  </button>
                )}

                {/* Scenario 5: Explicit attempt to approve locked Backfill */}
                {card.key === 'backfill' &&
                  (section.stages.pipe_laying.status !== 'Approved' || isHoldActive) && (
                    <button
                      type="button"
                      onClick={() => onAttemptLockedBackfill(section.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium border border-[#E5C2BE] text-[#B42318] bg-[#FDF2F2] hover:bg-[#FAE5E3] cursor-pointer whitespace-nowrap"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Attempt Backfill Approval
                    </button>
                  )}

                {st.status === 'Approved' && card.key !== 'final_verification' && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#156E4F] font-medium ml-auto">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Locked record
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Submission attempts list */}
      {sectionSubmissions.length > 0 && (
        <section className="bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E0D5]">
            <h3 className="font-display text-sm font-bold text-[#1C2224]">
              Submission Attempts for {section.id} ({sectionSubmissions.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-[#F8F6F1] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A5458]">
                  <th className="px-5 py-2">Attempt</th>
                  <th className="px-4 py-2">Stage</th>
                  <th className="px-4 py-2">Submitted</th>
                  <th className="px-4 py-2">Duplicate Check</th>
                  <th className="px-4 py-2">Review</th>
                  <th className="px-5 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9DF] text-xs">
                {sectionSubmissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#FAF8F4]">
                    <td className="px-5 py-2.5 font-mono text-[#0D3B3E] font-medium">
                      {sub.id}
                    </td>
                    <td className="px-4 py-2.5">{STAGE_LABELS[sub.stage]}</td>
                    <td className="px-4 py-2.5 tabular-nums text-[#525C60]">
                      {formatTimestamp(sub.submittedAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        status={sub.verification.duplicate.passed ? 'Passed' : 'Warning'}
                      />
                      <span className="ml-2 text-[#687377]">
                        {sub.verification.duplicate.statusLabel}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusText status={sub.reviewStatus} />
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenApprovals(sub.id)}
                        className="font-medium text-[#0F5257] hover:underline cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

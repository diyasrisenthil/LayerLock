import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MapPin,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
  STAGE_LABELS,
  type LayerLockState,
  type UserRole,
} from '../types/layerlock';
import { EvidenceImage } from '../components/EvidenceImage';
import { StatusText } from '../components/StatusText';
import { formatShortHash, formatTimestamp } from '../utils/crypto';

interface EngineerApprovalsViewProps {
  state: LayerLockState;
  role: UserRole;
  initialSubmissionId?: string;
  onApproveSubmission: (submissionId: string) => void;
  onRejectSubmission: (submissionId: string, reason: string) => void;
  onOpenVerification: (submissionId: string) => void;
}

export const EngineerApprovalsView: React.FC<EngineerApprovalsViewProps> = ({
  state,
  role,
  initialSubmissionId,
  onApproveSubmission,
  onRejectSubmission,
  onOpenVerification,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'decided'>('all');
  const [selectedId, setSelectedId] = useState(
    initialSubmissionId ||
      state.submissions.find((s) => s.reviewStatus === 'Pending Review')?.id ||
      state.submissions[0]?.id ||
      ''
  );
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  useEffect(() => {
    if (initialSubmissionId) {
      setSelectedId(initialSubmissionId);
      setRejectMode(false);
      setRejectReason('');
      setRejectError('');
    }
  }, [initialSubmissionId]);

  const filtered = state.submissions.filter((s) => {
    if (filter === 'pending') return s.reviewStatus === 'Pending Review';
    if (filter === 'decided') return s.reviewStatus !== 'Pending Review';
    return true;
  });

  const selected =
    state.submissions.find((s) => s.id === selectedId) || filtered[0] || state.submissions[0];
  const project = state.projects.find((p) => p.id === selected?.projectId);
  const section = state.sections.find((s) => s.id === selected?.sectionId);

  const priorAttempts = selected
    ? state.submissions.filter(
        (s) =>
          s.sectionId === selected.sectionId &&
          s.stage === selected.stage &&
          s.id !== selected.id
      )
    : [];

  const handleConfirmReject = () => {
    if (!selected) return;
    if (!rejectReason.trim() || rejectReason.trim().length < 8) {
      setRejectError('Please enter a clear rejection reason (minimum 8 characters).');
      return;
    }
    setRejectError('');
    onRejectSubmission(selected.id, rejectReason.trim());
    setRejectMode(false);
    setRejectReason('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1C2224]">
            Engineer Approvals
          </h1>
          <p className="text-sm text-[#525C60] mt-1">
            Review submitted field evidence, automated verification flags, and measurements before unlocking the next construction layer.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFECE3] rounded-md self-start sm:self-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending Review' },
              { id: 'decided', label: 'Decided' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-[#1C2224] shadow-sm'
                  : 'text-[#525C60] hover:text-[#1C2224]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {role !== 'engineer' && (
        <div className="rounded-md border border-[#E6D5A8] bg-[#FDF6E2] px-4 py-3 text-xs text-[#6B4B00]">
          Active role is <span className="font-semibold">{role === 'authority' ? 'Government Authority' : 'Contractor'}</span>.
          Engineer decisions are signed under <span className="font-semibold">Engineer 01</span> for demonstration convenience.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Queue list */}
        <div className="lg:col-span-4 bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5E0D5] text-xs font-semibold text-[#4A5458]">
            Review Queue ({filtered.length})
          </div>
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#687377]">
              No submissions match the selected filter.
            </div>
          ) : (
            <div className="divide-y divide-[#EDE9DF] max-h-[680px] overflow-y-auto">
              {filtered.map((sub) => {
                const active = sub.id === selected?.id;
                const hasFlag =
                  !sub.verification.duplicate.passed ||
                  !sub.verification.location.passed ||
                  !sub.verification.requirements.passed;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(sub.id);
                      setRejectMode(false);
                      setRejectError('');
                    }}
                    className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#EBF2F2]' : 'hover:bg-[#FAF8F4]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#0D3B3E]">
                        {sub.sectionId} · {STAGE_LABELS[sub.stage]}
                      </span>
                      <StatusText status={sub.reviewStatus} />
                    </div>
                    <div className="text-[11px] text-[#525C60] mt-1 font-mono">
                      {sub.id} (Attempt #{sub.attemptNumber})
                    </div>
                    <div className="flex items-center justify-between mt-1.5 text-[11px]">
                      <span className="text-[#687377] tabular-nums">
                        {formatTimestamp(sub.submittedAt)}
                      </span>
                      {hasFlag && (
                        <span className="inline-flex items-center gap-1 text-[#B42318] font-medium">
                          <AlertTriangle className="w-3 h-3" />
                          Flagged
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Review Workspace */}
        {selected ? (
          <div className="lg:col-span-8 bg-white border border-[#E5E0D5] rounded-md p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EDE9DF]">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#525C60]">
                  <span className="font-mono font-semibold text-[#0F5257]">{selected.projectId}</span>
                  <span>·</span>
                  <span>{selected.submittedBy}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#1C2224] mt-0.5">
                  {selected.sectionId} — {STAGE_LABELS[selected.stage]}
                </h2>
                <div className="text-xs text-[#525C60] mt-1 tabular-nums flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Submitted {formatTimestamp(selected.submittedAt)}</span>
                  <span>·</span>
                  <span className="font-mono">Attempt #{selected.attemptNumber}</span>
                </div>
              </div>
              <StatusText status={selected.reviewStatus} />
            </div>

            {selected.isTampered && (
              <div className="rounded border border-[#B42318] bg-[#FDF2F2] px-4 py-3 text-xs text-[#B42318] flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Tampering warning:</strong> Stored measurements on this approved record were altered in the Audit Tamper Lab. See Authority Audit to inspect hash mismatch.
                </span>
              </div>
            )}

            {/* Photo & Measurements split */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-6 space-y-2">
                <div className="rounded overflow-hidden border border-[#E5E0D5]">
                  <EvidenceImage
                    src={selected.imageUrl}
                    alt={selected.imageLabel}
                    className="w-full h-56 object-cover"
                  />
                </div>
                <div className="text-xs text-[#525C60] flex items-center justify-between gap-2">
                  <span className="truncate">{selected.imageLabel}</span>
                  <button
                    type="button"
                    onClick={() => onOpenVerification(selected.id)}
                    className="text-[#0F5257] font-medium hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Forensics
                  </button>
                </div>
              </div>

              <div className="md:col-span-6 space-y-3 text-xs">
                <div className="rounded border border-[#E5E0D5] bg-[#FAF8F4] p-3.5 space-y-2">
                  <div className="font-semibold text-[#1C2224]">Recorded Measurements</div>
                  {typeof selected.measurements.beddingThicknessCm === 'number' && (
                    <div className="flex justify-between tabular-nums">
                      <span className="text-[#525C60]">Bedding thickness</span>
                      <span className="font-mono font-medium text-[#1C2224]">
                        {selected.measurements.beddingThicknessCm} cm
                      </span>
                    </div>
                  )}
                  {typeof selected.measurements.trenchDepthCm === 'number' && (
                    <div className="flex justify-between tabular-nums">
                      <span className="text-[#525C60]">Trench depth</span>
                      <span className="font-mono font-medium text-[#1C2224]">
                        {selected.measurements.trenchDepthCm} cm
                      </span>
                    </div>
                  )}
                  {typeof selected.measurements.pipeOuterDiameterCm === 'number' && (
                    <div className="flex justify-between tabular-nums">
                      <span className="text-[#525C60]">Pipe outer diameter</span>
                      <span className="font-mono font-medium text-[#1C2224]">
                        {selected.measurements.pipeOuterDiameterCm} cm
                      </span>
                    </div>
                  )}
                  {typeof selected.measurements.expectedCoverCm === 'number' && (
                    <div className="flex justify-between pt-1.5 border-t border-[#E5E0D5] tabular-nums">
                      <span className="font-medium text-[#1C2224]">Expected cover</span>
                      <span className="font-mono font-bold text-[#0F5257]">
                        {selected.measurements.expectedCoverCm} cm (req ≥{' '}
                        {project?.requiredCoverDepthCm} cm)
                      </span>
                    </div>
                  )}
                  {typeof selected.measurements.finishedGroundLevelCm === 'number' && (
                    <div className="flex justify-between tabular-nums">
                      <span className="text-[#525C60]">Finished ground level</span>
                      <span className="font-mono font-medium text-[#1C2224]">
                        {selected.measurements.finishedGroundLevelCm} cm vs BM
                      </span>
                    </div>
                  )}
                  {typeof selected.measurements.measuredCoverCm === 'number' && (
                    <div className="flex justify-between pt-1.5 border-t border-[#E5E0D5] tabular-nums">
                      <span className="font-medium text-[#1C2224]">Measured cover</span>
                      <span className="font-mono font-bold text-[#156E4F]">
                        {selected.measurements.measuredCoverCm} cm (req ≥{' '}
                        {project?.requiredCoverDepthCm} cm)
                      </span>
                    </div>
                  )}
                </div>

                <div className="rounded border border-[#E5E0D5] bg-[#FAF8F4] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1C2224]">
                      <MapPin className="w-3.5 h-3.5 text-[#0F5257]" />
                      Location & Hashes
                    </span>
                    <StatusText status={selected.verification.location.passed ? 'Passed' : 'Warning'} />
                  </div>
                  <div className="font-mono text-[11px] text-[#4A5458] tabular-nums">
                    {selected.gpsLat.toFixed(5)}, {selected.gpsLng.toFixed(5)} · Offset{' '}
                    {selected.verification.location.distanceMeters} m
                  </div>
                  <div className="font-mono text-[11px] text-[#4A5458]">
                    Manifest: {formatShortHash(selected.manifestHash, 14, 8)}
                  </div>
                  <div className="text-[11px] text-[#525C60]">
                    Challenge: <span className="font-mono text-[#1C2224]">{selected.challengeCode}</span> ·
                    Duplicate: <span className="font-medium text-[#1C2224]">{selected.verification.duplicate.statusLabel}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Automated Verification Summary */}
            <div className="border-t border-[#EDE9DF] pt-4">
              <div className="text-xs font-semibold text-[#4A5458] mb-2.5">
                Automated Verification Summary
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {[
                  { label: 'Fresh Evidence', ok: selected.verification.freshEvidence.passed, detail: selected.challengeCode },
                  { label: 'GPS Zone Check', ok: selected.verification.location.passed, detail: `${selected.verification.location.distanceMeters} m offset` },
                  { label: 'Duplicate Check', ok: selected.verification.duplicate.passed, detail: `${selected.verification.duplicate.statusLabel}` },
                  { label: 'Completeness', ok: selected.verification.completeness.passed, detail: selected.verification.completeness.passed ? 'Complete' : 'Incomplete' },
                  { label: 'Spec Compliance', ok: selected.verification.requirements.passed, detail: selected.verification.requirements.passed ? 'Within spec' : 'Below spec' },
                ].map((c) => (
                  <div
                    key={c.label}
                    className={`rounded border px-3 py-2 flex items-center justify-between gap-2 ${
                      c.ok
                        ? 'border-[#D4E6DF] bg-[#F5FBF8]'
                        : 'border-[#F3C8C4] bg-[#FDF2F2]'
                    }`}
                  >
                    <div>
                      <div className="font-medium text-[#1C2224]">{c.label}</div>
                      <div className="text-[11px] text-[#525C60]">{c.detail}</div>
                    </div>
                    {c.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-[#156E4F] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#B42318] shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Decision Box */}
            {selected.reviewStatus === 'Pending Review' ? (
              <div className="pt-4 border-t border-[#EDE9DF] space-y-3">
                {section?.stages[selected.stage].status === 'Locked' && (
                  <div className="rounded border border-[#E6C97A] bg-[#FDF6E2] px-3.5 py-2.5 text-xs text-[#6B4B00]">
                    This stage is currently locked for {selected.sectionId}. Approving will be gated until the prior stage is complete.
                  </div>
                )}

                {!rejectMode ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onApproveSubmission(selected.id)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded text-sm font-semibold bg-[#156E4F] text-white hover:bg-[#11593F] transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Approve Stage
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectMode(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded text-sm font-semibold border border-[#B42318] text-[#B42318] bg-white hover:bg-[#FDF2F2] transition-colors cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject Stage
                    </button>
                  </div>
                ) : (
                  <div className="rounded border border-[#F3C8C4] bg-[#FDF2F2] p-4 space-y-3">
                    <div className="text-xs font-semibold text-[#B42318]">
                      Mandatory Rejection Reason
                    </div>
                    <textarea
                      rows={3}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Explain why this evidence is rejected and what corrective action the contractor must take…"
                      className="w-full rounded border border-[#E5C2BE] bg-white px-3 py-2 text-xs"
                    />
                    {rejectError && <div className="text-xs text-[#B42318]">{rejectError}</div>}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmReject}
                        className="px-4 py-2 rounded text-xs font-semibold bg-[#B42318] text-white hover:bg-[#911B12] cursor-pointer"
                      >
                        Confirm Rejection
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectMode(false);
                          setRejectError('');
                        }}
                        className="px-4 py-2 rounded text-xs font-medium border border-[#D5CFC2] bg-white text-[#1C2224] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`rounded border p-4 text-xs space-y-1 ${
                  selected.reviewStatus === 'Approved'
                    ? 'border-[#B5E0CE] bg-[#ECFDF5] text-[#11593F]'
                    : 'border-[#F3C8C4] bg-[#FDF2F2] text-[#B42318]'
                }`}
              >
                <div className="font-semibold">
                  Decision recorded: {selected.reviewStatus} by {selected.reviewedBy || 'Engineer 01'}
                </div>
                {selected.reviewedAt && (
                  <div className="opacity-80">{formatTimestamp(selected.reviewedAt)}</div>
                )}
                {selected.rejectionReason && (
                  <div className="pt-1">Reason: {selected.rejectionReason}</div>
                )}
              </div>
            )}

            {/* Previous attempts */}
            {priorAttempts.length > 0 && (
              <div className="pt-4 border-t border-[#EDE9DF] space-y-2">
                <div className="text-xs font-semibold text-[#4A5458]">
                  Previous Submission Attempts ({priorAttempts.length})
                </div>
                <div className="divide-y divide-[#EDE9DF] text-xs">
                  {priorAttempts.map((prev) => (
                    <div key={prev.id} className="py-2 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-mono font-medium text-[#0D3B3E]">{prev.id}</span>
                        <span className="text-[#687377] ml-2">
                          {formatTimestamp(prev.submittedAt)}
                        </span>
                      </div>
                      <StatusText status={prev.reviewStatus} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};

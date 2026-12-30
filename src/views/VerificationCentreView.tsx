import React, { useEffect, useState } from 'react';
import { ShieldCheck, MapPin, Copy, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { STAGE_LABELS, type LayerLockState } from '../types/layerlock';
import { EvidenceImage } from '../components/EvidenceImage';
import { StatusText } from '../components/StatusText';
import { dHashHexToBits, formatTimestamp } from '../utils/crypto';

interface VerificationCentreViewProps {
  state: LayerLockState;
  initialSubmissionId?: string;
  onOpenApprovals: (submissionId: string) => void;
}

export const VerificationCentreView: React.FC<VerificationCentreViewProps> = ({
  state,
  initialSubmissionId,
  onOpenApprovals,
}) => {
  const [selectedId, setSelectedId] = useState(
    initialSubmissionId || state.submissions[0]?.id || ''
  );

  useEffect(() => {
    if (initialSubmissionId) {
      setSelectedId(initialSubmissionId);
    }
  }, [initialSubmissionId]);

  const selected =
    state.submissions.find((s) => s.id === selectedId) || state.submissions[0];
  const matched = selected?.verification.duplicate.matchedSubmissionId
    ? state.submissions.find((s) => s.id === selected.verification.duplicate.matchedSubmissionId)
    : undefined;

  const bitsA = selected ? dHashHexToBits(selected.evidenceDHash) : '';
  const bitsB = matched ? dHashHexToBits(matched.evidenceDHash) : bitsA;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1C2224]">
          Verification Centre
        </h1>
        <p className="text-sm text-[#525C60] mt-1">
          Inspect real SHA-256 file hashes, 64-bit perceptual dHash fingerprints, GPS distance checks, and measurement compliance across all submissions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Submission list */}
        <div className="lg:col-span-4 bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5E0D5] text-xs font-semibold text-[#4A5458]">
            Submitted Evidence ({state.submissions.length})
          </div>
          <div className="divide-y divide-[#EDE9DF] max-h-[640px] overflow-y-auto">
            {state.submissions.map((sub) => {
              const active = sub.id === selected?.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedId(sub.id)}
                  className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                    active ? 'bg-[#EBF2F2]' : 'hover:bg-[#FAF8F4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#0D3B3E]">
                      {sub.id}
                    </span>
                    <StatusText status={sub.verification.overallStatus} />
                  </div>
                  <div className="text-xs text-[#4A5458] mt-1">
                    {sub.sectionId} · {STAGE_LABELS[sub.stage]}
                  </div>
                  <div className="text-[11px] text-[#687377] mt-0.5 tabular-nums">
                    {formatTimestamp(sub.submittedAt)} · {sub.verification.duplicate.statusLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Detailed forensics panel */}
        {selected ? (
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-[#E5E0D5] rounded-md p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EDE9DF]">
                <div>
                  <div className="font-mono text-xs text-[#0F5257] font-semibold">
                    {selected.id} · Attempt #{selected.attemptNumber}
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#1C2224] mt-0.5">
                    {selected.sectionId} — {STAGE_LABELS[selected.stage]}
                  </h2>
                  <p className="text-xs text-[#525C60] mt-0.5">
                    Challenge code <span className="font-mono text-[#1C2224]">{selected.challengeCode}</span> ·
                    Submitted {formatTimestamp(selected.submittedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenApprovals(selected.id)}
                  className="px-3.5 py-2 rounded bg-[#0D3B3E] text-white text-xs font-medium hover:bg-[#136268] cursor-pointer whitespace-nowrap"
                >
                  Open in Engineer Approvals
                </button>
              </div>

              {/* Duplicate Detection Side-by-Side */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2224]">
                    <Copy className="w-4 h-4 text-[#0F5257]" />
                    <span>Duplicate & Perceptual Hash Analysis</span>
                  </div>
                  <StatusText
                    status={selected.verification.duplicate.passed ? 'Passed' : 'Warning'}
                  />
                </div>

                {!selected.verification.duplicate.passed && (
                  <div className="rounded border border-[#F3C8C4] bg-[#FDF2F2] px-3.5 py-2.5 text-xs text-[#B42318] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{selected.verification.duplicate.note}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-[#E5E0D5] rounded overflow-hidden">
                    <EvidenceImage
                      src={selected.imageUrl}
                      alt={selected.imageLabel}
                      className="w-full h-44 object-cover"
                    />
                    <div className="p-3 bg-[#FAF8F4] text-[11px] space-y-1.5">
                      <div className="font-semibold text-[#1C2224]">
                        Candidate: {selected.id}
                      </div>
                      <div className="font-mono text-[#4A5458] break-all">
                        SHA-256: {selected.evidenceSha256.slice(0, 28)}…
                      </div>
                      <div className="font-mono text-[#0F5257]">
                        dHash: {selected.evidenceDHash}
                      </div>
                    </div>
                  </div>

                  {matched ? (
                    <div className="border border-[#E5C2BE] rounded overflow-hidden">
                      <EvidenceImage
                        src={matched.imageUrl}
                        alt={matched.imageLabel}
                        className="w-full h-44 object-cover"
                      />
                      <div className="p-3 bg-[#FDF2F2] text-[11px] space-y-1.5">
                        <div className="font-semibold text-[#B42318]">
                          Matched Record: {matched.id} ({matched.sectionId})
                        </div>
                        <div className="font-mono text-[#4A5458] break-all">
                          SHA-256: {matched.evidenceSha256.slice(0, 28)}…
                        </div>
                        <div className="font-mono text-[#B42318]">
                          dHash: {matched.evidenceDHash} · Hamming{' '}
                          {selected.verification.duplicate.hammingDistance ?? 0}/64 (
                          {selected.verification.duplicate.similarityPercent}% similar)
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-[#D5CFC2] rounded p-5 flex flex-col items-center justify-center text-center bg-[#FAF8F4]">
                      <CheckCircle2 className="w-6 h-6 text-[#156E4F] mb-2" />
                      <div className="text-xs font-semibold text-[#1C2224]">
                        No Duplicate Match Found
                      </div>
                      <p className="text-[11px] text-[#525C60] mt-1 max-w-[220px]">
                        Both the exact SHA-256 digest and 64-bit perceptual dHash are distinct from prior evidence.
                      </p>
                    </div>
                  )}
                </div>

                {/* 8x8 dHash bit fingerprint visual */}
                <div className="pt-3 border-t border-[#F0ECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-[#1C2224]">
                      64-bit Perceptual dHash Matrix (8×8 gradient bits)
                    </div>
                    <p className="text-[11px] text-[#525C60] mt-0.5">
                      {matched
                        ? 'Teal cells match the reference record; red cells indicate differing gradient bits.'
                        : 'Computed directly in browser via 9×8 grayscale canvas luminance comparison.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-8 gap-0.5 shrink-0" aria-label="Perceptual hash bit matrix">
                    {Array.from({ length: 64 }).map((_, i) => {
                      const differs = matched && bitsA[i] !== bitsB[i];
                      const on = bitsA[i] === '1';
                      return (
                        <div
                          key={i}
                          className={`w-3.5 h-3.5 rounded-[1px] ${
                            differs
                              ? 'bg-[#B42318]'
                              : on
                                ? 'bg-[#0D3B3E]'
                                : 'bg-[#E5E0D5]'
                          }`}
                          title={`Bit ${i}: ${bitsA[i]}${matched ? ` (ref ${bitsB[i]})` : ''}`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Location & Requirements */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#EDE9DF]">
                <div className="rounded border border-[#E5E0D5] p-4 bg-[#FAF8F4] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2224]">
                      <MapPin className="w-3.5 h-3.5 text-[#0F5257]" />
                      GPS Distance Check
                    </span>
                    <StatusText status={selected.verification.location.passed ? 'Passed' : 'Warning'} />
                  </div>
                  <div className="font-mono text-[11px] text-[#4A5458] space-y-1 tabular-nums">
                    <div>
                      Zone: {selected.verification.location.registeredLat.toFixed(5)},{' '}
                      {selected.verification.location.registeredLng.toFixed(5)}
                    </div>
                    <div>
                      Captured: {selected.verification.location.capturedLat.toFixed(5)},{' '}
                      {selected.verification.location.capturedLng.toFixed(5)}
                    </div>
                    <div
                      className={`font-semibold ${
                        selected.verification.location.passed ? 'text-[#156E4F]' : 'text-[#B42318]'
                      }`}
                    >
                      Offset: {selected.verification.location.distanceMeters} m /{' '}
                      {selected.verification.location.allowedRadiusMeters} m limit
                    </div>
                  </div>
                </div>

                <div className="rounded border border-[#E5E0D5] p-4 bg-[#FAF8F4] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2224]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0F5257]" />
                      Requirement Validation
                    </span>
                    <StatusText
                      status={selected.verification.requirements.passed ? 'Passed' : 'Warning'}
                    />
                  </div>
                  <div className="space-y-1">
                    {selected.verification.requirements.checks.map((c) => (
                      <div key={c.label} className="flex justify-between tabular-nums">
                        <span className="text-[#4A5458]">{c.label}</span>
                        <span className={`font-mono font-medium ${c.ok ? 'text-[#156E4F]' : 'text-[#B42318]'}`}>
                          {c.actual} ({c.expected})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 bg-white border border-[#E5E0D5] rounded-md p-8 text-center text-sm text-[#525C60]">
            No evidence submissions found.
          </div>
        )}
      </div>
    </div>
  );
};

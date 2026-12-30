import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Shuffle,
  Lock,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import {
  STAGE_LABELS,
  type LayerLockState,
  type LedgerRecord,
} from '../types/layerlock';
import {
  computeManifestHash,
  formatShortHash,
  formatTimestamp,
} from '../utils/crypto';
import { StatusText } from '../components/StatusText';

interface AuthorityAuditViewProps {
  state: LayerLockState;
  autoTriggerTamperNonce?: number;
  onSelectRandomInspection: (sectionId?: string) => void;
  onCompleteInspection: (inspectionId: string, mismatchDetected: boolean, findings: string) => void;
  onFinalVerifySection: (sectionId: string) => void;
  onRecordTamperEvent: (ledgerRecord: LedgerRecord, recalculatedHash: string, fieldDesc: string) => void;
  onResetTamperFlag: (submissionId: string) => void;
}

export const AuthorityAuditView: React.FC<AuthorityAuditViewProps> = ({
  state,
  autoTriggerTamperNonce,
  onSelectRandomInspection,
  onCompleteInspection,
  onFinalVerifySection,
  onRecordTamperEvent,
  onResetTamperFlag,
}) => {
  const approvedLedgerRecords = state.ledger.filter((l) => l.decision === 'Approved');
  const [selectedLedgerId, setSelectedLedgerId] = useState(
    approvedLedgerRecords.find((l) => l.sectionId === 'SEC-A004' && l.stage === 'pipe_laying')?.id ||
      approvedLedgerRecords[0]?.id ||
      ''
  );

  const selectedRecord =
    state.ledger.find((l) => l.id === selectedLedgerId) || approvedLedgerRecords[0];

  const [editedValue, setEditedValue] = useState('');
  const [tamperCheckResult, setTamperCheckResult] = useState<{
    originalHash: string;
    recalculatedHash: string;
    tampered: boolean;
    fieldLabel: string;
    originalVal: string;
    newVal: string;
  } | null>(null);

  const [inspectionNotes, setInspectionNotes] = useState('');

  // Determine which measurement field to expose for tamper demo
  const editableField = (() => {
    if (!selectedRecord) return null;
    const m = selectedRecord.canonicalSnapshot.measurements;
    if (typeof m.expectedCoverCm === 'number') {
      return { key: 'expectedCoverCm' as const, label: 'Expected Cover Depth (cm)', value: m.expectedCoverCm };
    }
    if (typeof m.measuredCoverCm === 'number') {
      return { key: 'measuredCoverCm' as const, label: 'Measured Cover Depth (cm)', value: m.measuredCoverCm };
    }
    return {
      key: 'beddingThicknessCm' as const,
      label: 'Bedding Thickness (cm)',
      value: m.beddingThicknessCm ?? 10,
    };
  })();

  useEffect(() => {
    if (editableField) {
      setEditedValue(String(editableField.value));
      setTamperCheckResult(null);
    }
  }, [selectedRecord?.id]);

  // Auto-run Scenario 6 tamper demonstration when triggered from Demo Mode
  useEffect(() => {
    if (!autoTriggerTamperNonce) return;
    const target =
      state.ledger.find((l) => l.sectionId === 'SEC-A004' && l.stage === 'pipe_laying') ||
      approvedLedgerRecords[0];
    if (!target) return;
    setSelectedLedgerId(target.id);
    const orig = target.canonicalSnapshot.measurements.expectedCoverCm ?? 32;
    const forged = orig - 12; // Alters 32 cm -> 20 cm
    setEditedValue(String(forged));
    runTamperVerification(target, 'expectedCoverCm', 'Expected Cover Depth (cm)', orig, forged);
  }, [autoTriggerTamperNonce]);

  const runTamperVerification = async (
    record: LedgerRecord,
    fieldKey: 'expectedCoverCm' | 'measuredCoverCm' | 'beddingThicknessCm',
    fieldLabel: string,
    originalVal: number,
    newVal: number
  ) => {
    const modifiedMeasurements = {
      ...record.canonicalSnapshot.measurements,
      [fieldKey]: newVal,
    };
    const recalculated = await computeManifestHash({
      evidenceSha256: record.canonicalSnapshot.evidenceSha256,
      measurements: modifiedMeasurements,
      gpsLat: record.canonicalSnapshot.gpsLat,
      gpsLng: record.canonicalSnapshot.gpsLng,
      sectionId: record.canonicalSnapshot.sectionId,
      stage: record.canonicalSnapshot.stage,
    });
    const tampered = recalculated !== record.manifestHash;
    setTamperCheckResult({
      originalHash: record.manifestHash,
      recalculatedHash: recalculated,
      tampered,
      fieldLabel,
      originalVal: String(originalVal),
      newVal: String(newVal),
    });
    if (tampered) {
      onRecordTamperEvent(record, recalculated, `${fieldLabel}: ${originalVal} → ${newVal}`);
    }
  };

  const handleTamperSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || !editableField) return;
    const parsed = Number(editedValue);
    if (Number.isNaN(parsed)) return;
    await runTamperVerification(
      selectedRecord,
      editableField.key,
      editableField.label,
      editableField.value,
      parsed
    );
  };

  const handleRestoreOriginal = () => {
    if (!selectedRecord || !editableField) return;
    setEditedValue(String(editableField.value));
    setTamperCheckResult({
      originalHash: selectedRecord.manifestHash,
      recalculatedHash: selectedRecord.manifestHash,
      tampered: false,
      fieldLabel: editableField.label,
      originalVal: String(editableField.value),
      newVal: String(editableField.value),
    });
    onResetTamperFlag(selectedRecord.submissionId);
  };

  const eligibleFinalSections = state.sections.filter(
    (s) =>
      s.stages.bedding.status === 'Approved' &&
      s.stages.pipe_laying.status === 'Approved' &&
      s.stages.backfill.status === 'Approved'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1C2224]">
            Authority Audit & Ledger
          </h1>
          <p className="text-sm text-[#525C60] mt-1">
            Final verification oversight, random independent inspections, and tamper-detection audit ledger.
          </p>
        </div>
        <div className="rounded border border-[#E6C97A] bg-[#FDF6E2] px-3 py-1.5 text-xs text-[#6B4B00] font-medium self-start sm:self-auto">
          Prototype Simulation — Local SHA-256 Ledger (Not live Ethereum Sepolia)
        </div>
      </div>

      {/* Tamper Detection Lab */}
      <section className="bg-white border border-[#E5E0D5] rounded-md p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EDE9DF]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1C2224]">
              Manifest Hash Tamper Detection Lab
            </h2>
            <p className="text-xs text-[#525C60] mt-0.5">
              Alter a measurement inside an approved record, recompute the real SHA-256 manifest hash, and compare against the anchored ledger hash.
            </p>
          </div>
          {tamperCheckResult && (
            <StatusText status={tamperCheckResult.tampered ? 'Rejected' : 'Passed'} />
          )}
        </div>

        <form onSubmit={handleTamperSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <label className="md:col-span-5 block">
            <span className="text-xs font-medium text-[#4A5458]">Anchored Ledger Record</span>
            <select
              value={selectedRecord?.id || ''}
              onChange={(e) => setSelectedLedgerId(e.target.value)}
              className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-xs font-mono bg-white"
            >
              {approvedLedgerRecords.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  Block #{rec.blockNumber} · {rec.sectionId} · {STAGE_LABELS[rec.stage]} ({rec.submissionId})
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-3 block">
            <span className="text-xs font-medium text-[#4A5458]">
              {editableField?.label || 'Measurement'}
            </span>
            <input
              type="number"
              value={editedValue}
              onChange={(e) => setEditedValue(e.target.value)}
              className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
            />
          </label>
          <div className="md:col-span-4 flex flex-wrap gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-[#0D3B3E] text-white hover:bg-[#136268] cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Recalculate & Compare
            </button>
            <button
              type="button"
              onClick={handleRestoreOriginal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium border border-[#D5CFC2] text-[#1C2224] hover:bg-[#F2EFE7] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Original
            </button>
          </div>
        </form>

        {tamperCheckResult && (
          <div
            className={`rounded-md border p-4 space-y-3 ${
              tamperCheckResult.tampered
                ? 'border-[#B42318] bg-[#FDF2F2]'
                : 'border-[#B5E0CE] bg-[#ECFDF5]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {tamperCheckResult.tampered ? (
                <ShieldAlert className="w-5 h-5 text-[#B42318] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#156E4F] shrink-0 mt-0.5" />
              )}
              <div>
                <div
                  className={`font-display text-sm font-bold ${
                    tamperCheckResult.tampered ? 'text-[#B42318]' : 'text-[#156E4F]'
                  }`}
                >
                  {tamperCheckResult.tampered
                    ? 'TAMPERING DETECTED — Manifest Hash Mismatch'
                    : 'Integrity Verified — Hashes Match'}
                </div>
                <p className="text-xs text-[#4A5458] mt-0.5">
                  {tamperCheckResult.tampered
                    ? `${tamperCheckResult.fieldLabel} was changed from ${tamperCheckResult.originalVal} to ${tamperCheckResult.newVal}. The newly computed SHA-256 digest does not match the anchored record.`
                    : `${tamperCheckResult.fieldLabel} matches the anchored manifest (${tamperCheckResult.originalVal}).`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono text-[11px]">
              <div className="bg-white border border-[#E5E0D5] rounded p-3">
                <div className="font-sans text-[10px] text-[#687377] mb-1">
                  Original Anchored Hash (Simulated Ledger)
                </div>
                <div className="text-[#1C2224] break-all">{tamperCheckResult.originalHash}</div>
              </div>
              <div
                className={`bg-white border rounded p-3 ${
                  tamperCheckResult.tampered ? 'border-[#E5C2BE]' : 'border-[#B5E0CE]'
                }`}
              >
                <div className="font-sans text-[10px] text-[#687377] mb-1">
                  Recalculated Hash (Current Record)
                </div>
                <div
                  className={`break-all ${
                    tamperCheckResult.tampered ? 'text-[#B42318] font-semibold' : 'text-[#156E4F]'
                  }`}
                >
                  {tamperCheckResult.recalculatedHash}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Random Independent Inspection & Final Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#E5E0D5] rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#1C2224]">
                Random Independent Inspection
              </h2>
              <p className="text-xs text-[#525C60] mt-0.5">
                Backfill approval stays digitally locked while an independent inspection hold is active.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectRandomInspection()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium bg-[#0D3B3E] text-white hover:bg-[#136268] cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Select Random Section
            </button>
          </div>

          {state.inspections.length === 0 ? (
            <div className="text-xs text-[#687377] py-6 text-center">
              No independent inspections scheduled yet.
            </div>
          ) : (
            <div className="divide-y divide-[#EDE9DF]">
              {state.inspections.map((insp) => {
                const sec = state.sections.find((s) => s.id === insp.sectionId);
                const proj = state.projects.find((p) => p.id === insp.projectId);
                return (
                  <div key={insp.id} className="py-4 first:pt-1 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#0D3B3E]">{insp.id}</span>
                        <span className="text-[#B8B0A0]">·</span>
                        <span className="font-mono font-semibold text-[#1C2224]">{insp.sectionId}</span>
                      </div>
                      <StatusText status={insp.status} />
                    </div>
                    <div className="text-[#4A5458] leading-relaxed">{insp.findings}</div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#687377]">
                      <span>Window: {formatTimestamp(insp.windowStart)} – {formatTimestamp(insp.windowEnd)}</span>
                      <span>Contractor: {proj?.contractorName}</span>
                      <span>Engineer: {proj?.engineerName}</span>
                      {sec && insp.holdActive && (
                        <span className="inline-flex items-center gap-1 text-[#9A6700] font-medium">
                          <Lock className="w-3 h-3" /> Backfill Hold Active
                        </span>
                      )}
                    </div>
                    {insp.holdActive && (
                      <div className="pt-2 space-y-2">
                        <input
                          type="text"
                          value={inspectionNotes}
                          onChange={(e) => setInspectionNotes(e.target.value)}
                          placeholder="Optional inspector field findings note…"
                          className="w-full rounded border border-[#D5CFC2] px-3 py-1.5 text-xs bg-white"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onCompleteInspection(
                                insp.id,
                                false,
                                inspectionNotes.trim() || 'Independent spot check matched submitted pipe-top level and bedding spec. Hold released.'
                              );
                              setInspectionNotes('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#156E4F] text-white text-xs font-medium cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Pass & Release Hold
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onCompleteInspection(
                                insp.id,
                                true,
                                inspectionNotes.trim() || 'Spot check mismatch: measured depth differed from contractor record by 8 cm.'
                              );
                              setInspectionNotes('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#B42318] text-[#B42318] bg-[#FDF2F2] text-xs font-medium cursor-pointer"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Flag Mismatch
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Final Verification Queue */}
        <section className="lg:col-span-5 bg-white border border-[#E5E0D5] rounded-md p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#1C2224]">
              Final Verification Status
            </h2>
            <p className="text-xs text-[#525C60] mt-0.5">
              Sections with all construction stages approved and ready for closure.
            </p>
          </div>
          <div className="divide-y divide-[#EDE9DF] text-xs">
            {eligibleFinalSections.length === 0 ? (
              <div className="py-6 text-center text-[#687377]">
                No sections have completed all three construction stages yet.
              </div>
            ) : (
              eligibleFinalSections.map((sec) => {
                const fin = sec.stages.final_verification;
                return (
                  <div key={sec.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-mono font-semibold text-[#0D3B3E]">{sec.id}</div>
                      <div className="text-[11px] text-[#687377]">{sec.locationLabel}</div>
                    </div>
                    {fin.status === 'Approved' ? (
                      <StatusText status="Approved" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => onFinalVerifySection(sec.id)}
                        className="px-3 py-1.5 rounded bg-[#0D3B3E] text-white text-xs font-medium hover:bg-[#136268] cursor-pointer whitespace-nowrap"
                      >
                        Approve Final
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Simulated Blockchain Ledger Table */}
      <section className="bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E0D5] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#1C2224]">
              Simulated Blockchain Audit Ledger ({state.ledger.length} entries)
            </h2>
            <p className="text-xs text-[#525C60] mt-0.5">
              Demonstration ledger storing canonical SHA-256 manifest hashes locally. No live Ethereum Sepolia transaction is claimed.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-[#F8F6F1] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A5458]">
                <th className="px-5 py-2.5">Block / Tx ID</th>
                <th className="px-4 py-2.5">Section & Stage</th>
                <th className="px-4 py-2.5">Manifest SHA-256</th>
                <th className="px-4 py-2.5">Decision</th>
                <th className="px-4 py-2.5">Engineer Wallet</th>
                <th className="px-5 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9DF] text-xs">
              {state.ledger.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#FAF8F4]">
                  <td className="px-5 py-3">
                    <div className="font-mono font-semibold text-[#0D3B3E] tabular-nums">
                      #{rec.blockNumber}
                    </div>
                    <div className="font-mono text-[10px] text-[#687377]">
                      {formatShortHash(rec.txId, 10, 6)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono font-medium text-[#1C2224]">{rec.sectionId}</div>
                    <div className="text-[11px] text-[#687377]">{STAGE_LABELS[rec.stage]}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#4A5458]">
                    {formatShortHash(rec.manifestHash, 12, 8)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusText
                      status={rec.decision === 'Rejected' ? 'Rejected' : 'Approved'}
                    />
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#525C60]">
                    {formatShortHash(rec.actorWallet, 8, 6)}
                  </td>
                  <td className="px-5 py-3 font-mono text-[11px] text-[#525C60] tabular-nums whitespace-nowrap">
                    {formatTimestamp(rec.timestamp)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

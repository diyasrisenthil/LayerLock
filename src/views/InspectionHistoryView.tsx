import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { STAGE_LABELS, type LayerLockState, type StageKey } from '../types/layerlock';
import { StatusText } from '../components/StatusText';
import { formatTimestamp } from '../utils/crypto';

interface InspectionHistoryViewProps {
  state: LayerLockState;
  onOpenReview: (submissionId: string) => void;
}

export const InspectionHistoryView: React.FC<InspectionHistoryViewProps> = ({
  state,
  onOpenReview,
}) => {
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.history.filter((evt) => {
      if (projectFilter !== 'ALL' && evt.projectId !== projectFilter) return false;
      if (sectionFilter !== 'ALL' && evt.sectionId !== sectionFilter) return false;
      if (stageFilter !== 'ALL' && evt.stage !== stageFilter) return false;
      if (statusFilter !== 'ALL' && evt.status !== statusFilter) return false;
      if (q) {
        const hay = `${evt.eventType} ${evt.summary} ${evt.details || ''} ${evt.actor} ${evt.sectionId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.history, projectFilter, sectionFilter, stageFilter, statusFilter, query]);

  const stageLabel = (st: StageKey | 'registration' | 'audit') => {
    if (st === 'registration') return 'Registration';
    if (st === 'audit') return 'Audit & Ledger';
    return STAGE_LABELS[st];
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1C2224]">
          Inspection History
        </h1>
        <p className="text-sm text-[#525C60] mt-1">
          Immutable chronological log of submissions, automatic verification outcomes, rejections, resubmissions, approvals, and ledger anchors.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E5E0D5] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-1">
          <Search className="w-4 h-4 text-[#687377] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events…"
            className="w-full rounded border border-[#D5CFC2] pl-9 pr-3 py-2 text-xs bg-white"
          />
        </div>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded border border-[#D5CFC2] px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Projects</option>
          {state.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id}
            </option>
          ))}
        </select>
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="rounded border border-[#D5CFC2] px-3 py-2 text-xs bg-white font-mono"
        >
          <option value="ALL">All Sections</option>
          {state.sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.id}
            </option>
          ))}
        </select>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="rounded border border-[#D5CFC2] px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Stages</option>
          <option value="registration">Registration</option>
          <option value="bedding">Bedding</option>
          <option value="pipe_laying">Pipe Laying</option>
          <option value="backfill">Backfill</option>
          <option value="final_verification">Final Verification</option>
          <option value="audit">Audit & Ledger</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded border border-[#D5CFC2] px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
          <option value="Warning">Warning</option>
          <option value="Blocked">Blocked</option>
          <option value="Pending">Pending</option>
          <option value="Info">Info</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E5E0D5] text-xs text-[#525C60]">
          Showing <span className="font-semibold text-[#1C2224] tabular-nums">{filtered.length}</span>{' '}
          of {state.history.length} chronological records
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-[#F8F6F1] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A5458]">
                <th className="px-5 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Section / Stage</th>
                <th className="px-4 py-2.5">Event</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9DF] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-[#687377]">
                    No inspection history records match the active filters.
                  </td>
                </tr>
              ) : (
                filtered.map((evt) => (
                  <tr key={evt.id} className="hover:bg-[#FAF8F4] align-top">
                    <td className="px-5 py-3 font-mono text-[11px] text-[#525C60] tabular-nums whitespace-nowrap">
                      {formatTimestamp(evt.timestamp)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono font-semibold text-[#0D3B3E]">{evt.sectionId}</div>
                      <div className="text-[11px] text-[#687377]">{stageLabel(evt.stage)}</div>
                    </td>
                    <td className="px-4 py-3 max-w-md">
                      <div className="font-semibold text-[#1C2224]">{evt.eventType}</div>
                      <div className="text-[#4A5458] mt-0.5 leading-relaxed">{evt.summary}</div>
                      {evt.details && (
                        <div className="text-[11px] text-[#687377] mt-0.5">{evt.details}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#4A5458] whitespace-nowrap">{evt.actor}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText status={evt.status} />
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {evt.submissionId ? (
                        <button
                          type="button"
                          onClick={() => onOpenReview(evt.submissionId!)}
                          className="font-medium text-[#0F5257] hover:underline cursor-pointer"
                        >
                          View
                        </button>
                      ) : evt.txId ? (
                        <span className="font-mono text-[10px] text-[#687377]">
                          {evt.txId.slice(0, 10)}…
                        </span>
                      ) : (
                        <span className="text-[#B8B0A0]">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

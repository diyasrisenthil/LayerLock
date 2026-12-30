import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  ArrowRight,
  MapPin,
  AlertTriangle,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  EVIDENCE_ASSETS,
  STAGE_LABELS,
  type LayerLockState,
  type NavPage,
  type StageKey,
} from '../types/layerlock';
import { EvidenceImage } from '../components/EvidenceImage';
import { StatusText } from '../components/StatusText';
import { formatTimestamp } from '../utils/crypto';

interface OverviewViewProps {
  state: LayerLockState;
  onNavigate: (page: NavPage) => void;
  onOpenSection: (sectionId: string) => void;
  onOpenDemo: () => void;
  onOpenReview: (submissionId: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  onNavigate,
  onOpenSection,
  onOpenDemo,
  onOpenReview,
}) => {
  const totalProjects = state.projects.length;
  const totalSections = state.sections.length;

  const approvedStages = state.sections.reduce((acc, sec) => {
    return (
      acc +
      (['bedding', 'pipe_laying', 'backfill', 'final_verification'] as StageKey[]).filter(
        (k) => sec.stages[k].status === 'Approved'
      ).length
    );
  }, 0);

  const pendingApprovals = state.submissions.filter(
    (s) => s.reviewStatus === 'Pending Review'
  ).length;

  const rejectedSubmissions = state.submissions.filter(
    (s) => s.reviewStatus === 'Rejected'
  ).length;

  const alertSubmissions = state.submissions.filter(
    (s) =>
      !s.verification.location.passed ||
      !s.verification.duplicate.passed ||
      !s.verification.requirements.passed ||
      s.isTampered
  );

  // Build section-stage progress data for Recharts
  const chartData = state.sections.map((sec) => {
    const score = (status: string) => {
      if (status === 'Approved') return 1;
      return 0;
    };
    const pendingScore = (status: string) => {
      if (status === 'Submitted' || status === 'Under Review' || status === 'Pending') return 1;
      return 0;
    };
    const rejectedScore = (status: string) => {
      if (status === 'Rejected') return 1;
      return 0;
    };
    const stages = Object.values(sec.stages);
    return {
      section: sec.id,
      Approved: stages.reduce((s, st) => s + score(st.status), 0),
      'In Progress': stages.reduce((s, st) => s + pendingScore(st.status), 0),
      Rejected: stages.reduce((s, st) => s + rejectedScore(st.status), 0),
      Locked: stages.filter((st) => st.status === 'Locked').length,
    };
  });

  const primaryProject = state.projects[0];

  const kpis = [
    { label: 'Total Projects', value: totalProjects, tone: 'text-[#1C2224]' },
    { label: 'Construction Sections', value: totalSections, tone: 'text-[#1C2224]' },
    { label: 'Approved Stages', value: approvedStages, tone: 'text-[#156E4F]' },
    { label: 'Pending Approvals', value: pendingApprovals, tone: 'text-[#0F5257]' },
    { label: 'Rejected Submissions', value: rejectedSubmissions, tone: 'text-[#B42318]' },
    { label: 'Verification Alerts', value: alertSubmissions.length, tone: 'text-[#9A6700]' },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Mission Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E5E0D5] rounded-md overflow-hidden items-stretch">
        <div className="lg:col-span-7 p-6 lg:p-7 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-[#0F5257] tracking-wide">
              Municipal Underground Infrastructure Oversight
            </p>
            <h1 className="font-display text-2xl lg:text-[28px] font-bold text-[#1C2224] mt-1.5 tracking-tight text-balance">
              Verify every pipeline layer before soil hides the work.
            </h1>
            <p className="text-sm text-[#4A5458] mt-2.5 leading-relaxed max-w-2xl">
              LayerLock ties section QR codes, location-linked evidence, real SHA-256 and
              perceptual duplicate checks, engineer sign-off, and stage locks into one
              accountable record from bedding through backfill.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenDemo}
              className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium bg-[#0D3B3E] text-white hover:bg-[#136268] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 text-[#F2B705]" />
              Launch Demo Mode
            </button>
            <button
              type="button"
              onClick={() => onNavigate('submission')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-sm font-medium border border-[#D5CFC2] text-[#1C2224] hover:bg-[#F2EFE7] transition-colors cursor-pointer whitespace-nowrap"
            >
              Submit Evidence
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0F5257] hover:underline cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Inspect Ledger
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-0 bg-[#0D3B3E]">
          <EvidenceImage
            src={EVIDENCE_ASSETS.overviewHero}
            alt="Municipal underground water pipeline trench construction corridor"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D3B3E]/85 via-[#0D3B3E]/25 to-transparent flex flex-col justify-end p-5 text-white">
            <div className="font-mono text-[11px] text-[#F2B705]">
              {primaryProject?.id} · {primaryProject?.locationName}
            </div>
            <div className="text-sm font-semibold mt-0.5 leading-snug">
              {primaryProject?.name}
            </div>
            <div className="text-xs text-[#E3ECEC] mt-1 tabular-nums">
              Required cover {primaryProject?.requiredCoverDepthCm} cm ·{' '}
              {primaryProject?.defaultHoldHours}h post-approval hold
            </div>
          </div>
        </div>
      </section>

      {/* KPI Strip — Full width hairline grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-white border border-[#E5E0D5] rounded-md divide-y sm:divide-y-0 sm:divide-x divide-[#E5E0D5]">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="px-4 py-4">
            <div className="text-xs text-[#525C60]">{kpi.label}</div>
            <div className={`font-display text-2xl font-bold mt-1 tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      {/* Chart + Critical Verification Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#E5E0D5] rounded-md p-5 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#1C2224]">
                Stage Progress by Construction Section
              </h2>
              <p className="text-xs text-[#525C60] mt-0.5">
                Four tracked gates per section: Bedding, Pipe Laying, Backfill, Final Verification
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sections')}
              className="text-xs font-medium text-[#0F5257] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View sections
            </button>
          </div>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9DF" vertical={false} />
                <XAxis
                  dataKey="section"
                  tick={{ fill: '#4A5458', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#E5E0D5' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 4]}
                  ticks={[0, 1, 2, 3, 4]}
                  tick={{ fill: '#687377', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E0D5',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="Approved" stackId="a" fill="#156E4F" radius={[0, 0, 0, 0]} />
                <Bar dataKey="In Progress" stackId="a" fill="#C88A0E" />
                <Bar dataKey="Rejected" stackId="a" fill="#B42318" />
                <Bar dataKey="Locked" stackId="a" fill="#DDD7C9" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E5E0D5] rounded-md p-5 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#1C2224]">
                Critical Verification Alerts
              </h2>
              <p className="text-xs text-[#525C60] mt-0.5">
                Flagged duplicates, out-of-zone GPS, spec shortfalls, or tampering
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('verification')}
              className="text-xs font-medium text-[#0F5257] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open centre
            </button>
          </div>

          {alertSubmissions.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#525C60] py-8">
              No active verification alerts.
            </div>
          ) : (
            <div className="divide-y divide-[#EDE9DF] flex-1">
              {alertSubmissions.slice(0, 4).map((sub) => {
                const reasons: string[] = [];
                if (sub.isTampered) reasons.push('Record tampering detected (hash mismatch)');
                if (!sub.verification.duplicate.passed)
                  reasons.push(`${sub.verification.duplicate.statusLabel} (${sub.verification.duplicate.similarityPercent}%)`);
                if (!sub.verification.location.passed)
                  reasons.push(`Out of zone (+${sub.verification.location.distanceMeters} m)`);
                if (!sub.verification.requirements.passed)
                  reasons.push('Measurement below project specification');

                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onOpenReview(sub.id)}
                    className="w-full py-3 text-left hover:bg-[#F8F6F1] px-2 -mx-2 rounded transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B42318]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-mono">{sub.sectionId}</span>
                        <span className="text-[#687377] font-normal">·</span>
                        <span className="text-[#1C2224]">{STAGE_LABELS[sub.stage]}</span>
                      </span>
                      <span className="text-[11px] text-[#687377] tabular-nums">
                        {formatTimestamp(sub.submittedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A5458] mt-1 leading-relaxed">
                      {reasons.join(' · ')}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {primaryProject && (
            <div className="mt-4 pt-3.5 border-t border-[#E5E0D5] flex items-start gap-2.5 text-xs text-[#4A5458]">
              <MapPin className="w-4 h-4 text-[#0F5257] shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-[#1C2224]">
                  Registered Zone Center · {primaryProject.locationName}
                </div>
                <div className="font-mono text-[11px] text-[#525C60] mt-0.5 tabular-nums">
                  {primaryProject.zoneLat.toFixed(5)}° N, {primaryProject.zoneLng.toFixed(5)}° E ·
                  Radius ±{primaryProject.allowedRadiusMeters} m
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Section-wise status table */}
      <section className="bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E0D5] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#1C2224]">
              Section-Wise Status Matrix
            </h2>
            <p className="text-xs text-[#525C60] mt-0.5">
              Select any section to inspect its locked workflow, QR code, and hold timer
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-[#F8F6F1] border-b border-[#E5E0D5] text-[12px] font-semibold text-[#4A5458]">
                <th className="px-5 py-2.5">Section ID</th>
                <th className="px-4 py-2.5">Project</th>
                <th className="px-4 py-2.5">Bedding</th>
                <th className="px-4 py-2.5">Pipe Laying</th>
                <th className="px-4 py-2.5">Backfill</th>
                <th className="px-4 py-2.5">Final Verification</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9DF] text-sm">
              {state.sections.map((sec) => {
                const proj = state.projects.find((p) => p.id === sec.projectId);
                return (
                  <tr key={sec.id} className="hover:bg-[#FAF8F4] transition-colors">
                    <td className="px-5 py-3">
                      <div className="font-mono text-xs font-semibold text-[#0D3B3E]">
                        {sec.id}
                      </div>
                      <div className="text-[11px] text-[#687377] mt-0.5 tabular-nums">
                        {sec.chainageLabel}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-medium text-[#1C2224]">{proj?.id}</div>
                      <div className="text-[11px] text-[#687377] truncate max-w-[180px]">
                        {sec.locationLabel}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={sec.stages.bedding.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={sec.stages.pipe_laying.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={sec.stages.backfill.status} />
                      {sec.independentInspectionSelected && (
                        <div className="text-[11px] text-[#9A6700] mt-0.5">
                          Inspection hold active
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={sec.stages.final_verification.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenSection(sec.id)}
                        className="text-xs font-medium text-[#0F5257] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Inspection Activity */}
      <section className="bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E0D5] flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-bold text-[#1C2224]">
            Recent Inspection Activity
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-[#0F5257] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Full history
          </button>
        </div>
        <div className="divide-y divide-[#EDE9DF]">
          {state.history.slice(0, 6).map((evt) => (
            <div
              key={evt.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#1C2224]">{evt.eventType}</span>
                  <span className="text-[#B8B0A0]">·</span>
                  <span className="font-mono text-[#0F5257]">{evt.sectionId}</span>
                  <span className="text-[#B8B0A0]">·</span>
                  <span className="text-[#525C60]">{evt.actor}</span>
                </div>
                <p className="text-xs text-[#4A5458] mt-1">{evt.summary}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <StatusText status={evt.status} />
                <span className="text-[11px] font-mono text-[#687377] tabular-nums whitespace-nowrap">
                  {formatTimestamp(evt.timestamp)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

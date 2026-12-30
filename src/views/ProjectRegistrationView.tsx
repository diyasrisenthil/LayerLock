import React, { useState } from 'react';
import { Plus, FolderPlus, MapPin, QrCode, ArrowRight } from 'lucide-react';
import type {
  ConstructionSection,
  LayerLockState,
  ProjectRecord,
  UserRole,
} from '../types/layerlock';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import { formatTimestamp } from '../utils/crypto';

interface ProjectRegistrationViewProps {
  state: LayerLockState;
  role: UserRole;
  onAddProject: (project: ProjectRecord, firstSection: ConstructionSection) => void;
  onAddSection: (section: ConstructionSection) => void;
  onOpenSection: (sectionId: string) => void;
}

export const ProjectRegistrationView: React.FC<ProjectRegistrationViewProps> = ({
  state,
  role,
  onAddProject,
  onAddSection,
  onOpenSection,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState(state.projects[0]?.id || '');
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);

  // Add Section state
  const [chainage, setChainage] = useState('0+480 – 0+600 m');
  const [sectionLoc, setSectionLoc] = useState('Zone A · East Pump Corridor');
  const [sectionLat, setSectionLat] = useState('12.97170');
  const [sectionLng, setSectionLng] = useState('77.59472');

  // New Project state
  const [projName, setProjName] = useState('');
  const [projLocation, setProjLocation] = useState('');
  const [coverDepth, setCoverDepth] = useState('30');
  const [beddingDepth, setBeddingDepth] = useState('10');
  const [holdHours, setHoldHours] = useState('24');
  const [contractor, setContractor] = useState('ABC Infrastructure Contractors');
  const [engineer, setEngineer] = useState('Engineer 01');
  const [lat, setLat] = useState('12.9722');
  const [lng, setLng] = useState('77.5955');
  const [formError, setFormError] = useState('');

  const activeProject =
    state.projects.find((p) => p.id === selectedProjectId) || state.projects[0];
  const projectSections = state.sections.filter((s) => s.projectId === activeProject?.id);

  const handleRegisterSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    if (!chainage.trim() || !sectionLoc.trim()) {
      setFormError('Enter both chainage range and section location label.');
      return;
    }
    setFormError('');
    const zoneLetter = activeProject.locationName.includes('Zone B')
      ? 'B'
      : activeProject.id.slice(-1);
    const nextNum = projectSections.length + 1;
    const prefix = activeProject.id === 'LL-2027-001' ? 'A' : zoneLetter.toUpperCase();
    const id = `SEC-${prefix}${String(nextNum).padStart(3, '0')}`;

    const newSection: ConstructionSection = {
      id,
      projectId: activeProject.id,
      chainageLabel: chainage.trim(),
      locationLabel: sectionLoc.trim(),
      lat: parseFloat(sectionLat) || activeProject.zoneLat,
      lng: parseFloat(sectionLng) || activeProject.zoneLng,
      qrPayload: `LAYERLOCK|${activeProject.id}|${id}`,
      registeredAt: new Date().toISOString(),
      stages: {
        bedding: { status: 'Pending' },
        pipe_laying: { status: 'Locked' },
        backfill: { status: 'Locked' },
        final_verification: { status: 'Locked' },
      },
      holdEndsAt: null,
      independentInspectionSelected: false,
    };

    onAddSection(newSection);
    setChainage(`0+${nextNum * 120} – 0+${(nextNum + 1) * 120} m`);
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim() || !projLocation.trim()) {
      setFormError('Project name and location are required.');
      return;
    }
    setFormError('');
    const nextIdx = state.projects.length + 1;
    const projId = `LL-2027-${String(nextIdx).padStart(3, '0')}`;
    const sectionId = `SEC-P${nextIdx}01`;

    const newProject: ProjectRecord = {
      id: projId,
      name: projName.trim(),
      locationName: projLocation.trim(),
      zoneLat: parseFloat(lat) || 12.9722,
      zoneLng: parseFloat(lng) || 77.5955,
      allowedRadiusMeters: 50,
      requiredCoverDepthCm: Number(coverDepth) || 30,
      requiredBeddingCm: Number(beddingDepth) || 10,
      benchmarkRefLabel: `BM-${projId.slice(-3)} Reference Pier`,
      benchmarkLevelCm: 4300,
      defaultHoldHours: Number(holdHours) || 24,
      contractorName: contractor.trim() || 'ABC Infrastructure Contractors',
      engineerName: engineer.trim() || 'Engineer 01',
      engineerWallet: '0x7a3C91E2b4F80D15a6E92B4C71D34F801a9B2E01',
      createdAt: new Date().toISOString(),
    };

    const firstSection: ConstructionSection = {
      id: sectionId,
      projectId: projId,
      chainageLabel: '0+000 – 0+120 m',
      locationLabel: `${projLocation.trim()} · Starting Span`,
      lat: newProject.zoneLat,
      lng: newProject.zoneLng,
      qrPayload: `LAYERLOCK|${projId}|${sectionId}`,
      registeredAt: new Date().toISOString(),
      stages: {
        bedding: { status: 'Pending' },
        pipe_laying: { status: 'Locked' },
        backfill: { status: 'Locked' },
        final_verification: { status: 'Locked' },
      },
      holdEndsAt: null,
      independentInspectionSelected: false,
    };

    onAddProject(newProject, firstSection);
    setSelectedProjectId(projId);
    setShowNewProjectForm(false);
    setProjName('');
    setProjLocation('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1C2224]">
            Project Registration
          </h1>
          <p className="text-sm text-[#525C60] mt-1">
            Configure construction parameters, assign contractors and engineers, and issue section QR codes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewProjectForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium bg-[#0D3B3E] text-white hover:bg-[#136268] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <FolderPlus className="w-4 h-4" />
          {showNewProjectForm ? 'Cancel New Project' : 'Register New Project'}
        </button>
      </div>

      {role !== 'authority' && (
        <div className="rounded-md border border-[#E6D5A8] bg-[#FDF6E2] px-4 py-3 text-xs text-[#6B4B00]">
          Viewing as <span className="font-semibold">{role === 'contractor' ? 'Contractor' : 'Site Engineer'}</span>.
          Project registration is normally performed by the Government Authority — switch roles in the top bar anytime.
        </div>
      )}

      {/* New Project Form */}
      {showNewProjectForm && (
        <form
          onSubmit={handleCreateProject}
          className="bg-white border border-[#E5E0D5] rounded-md p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#1C2224]">
            New Infrastructure Project
          </h2>
          {formError && (
            <div className="text-xs text-[#B42318] bg-[#FDF2F2] border border-[#F3C8C4] rounded px-3 py-2">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Project Name *</span>
              <input
                type="text"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                placeholder="e.g. Feeder Water Main – Zone C"
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Location / Zone *</span>
              <input
                type="text"
                value={projLocation}
                onChange={(e) => setProjLocation(e.target.value)}
                placeholder="e.g. Construction Zone C"
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Required Cover Depth (cm)</span>
              <input
                type="number"
                value={coverDepth}
                onChange={(e) => setCoverDepth(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Minimum Bedding (cm)</span>
              <input
                type="number"
                value={beddingDepth}
                onChange={(e) => setBeddingDepth(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Inspection Hold (hours)</span>
              <input
                type="number"
                value={holdHours}
                onChange={(e) => setHoldHours(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Assigned Contractor</span>
              <input
                type="text"
                value={contractor}
                onChange={(e) => setContractor(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Assigned Site Engineer</span>
              <input
                type="text"
                value={engineer}
                onChange={(e) => setEngineer(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Zone Latitude</span>
              <input
                type="text"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Zone Longitude</span>
              <input
                type="text"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium bg-[#0F5257] text-white hover:bg-[#136268] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Project & First Section
            </button>
          </div>
        </form>
      )}

      {/* Project Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {state.projects.map((p) => {
          const active = p.id === activeProject?.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProjectId(p.id)}
              className={`px-3.5 py-2 rounded text-left border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0D3B3E] text-white border-[#0D3B3E]'
                  : 'bg-white text-[#1C2224] border-[#E5E0D5] hover:bg-[#F2EFE7]'
              }`}
            >
              <div className="font-mono text-[11px] opacity-80">{p.id}</div>
              <div className="text-xs font-semibold mt-0.5">{p.name}</div>
            </button>
          );
        })}
      </div>

      {/* Selected Project Details + QR */}
      {activeProject && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-[#E5E0D5] rounded-md p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9DF] pb-4">
              <div>
                <div className="font-mono text-xs text-[#0F5257] font-semibold">
                  {activeProject.id}
                </div>
                <h2 className="font-display text-xl font-bold text-[#1C2224] mt-0.5">
                  {activeProject.name}
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-[#525C60] mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#0F5257]" />
                  <span>{activeProject.locationName}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {activeProject.zoneLat.toFixed(5)}, {activeProject.zoneLng.toFixed(5)}
                  </span>
                </div>
              </div>
              <div className="text-right text-xs text-[#525C60]">
                <div>Registered</div>
                <div className="font-mono text-[#1C2224] mt-0.5">
                  {formatTimestamp(activeProject.createdAt)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-4 gap-x-6 text-sm">
              <div>
                <div className="text-xs text-[#687377]">Required Cover Depth</div>
                <div className="font-mono font-semibold text-[#1C2224] mt-0.5 tabular-nums">
                  {activeProject.requiredCoverDepthCm} cm (illustrative)
                </div>
              </div>
              <div>
                <div className="text-xs text-[#687377]">Minimum Bedding</div>
                <div className="font-mono font-semibold text-[#1C2224] mt-0.5 tabular-nums">
                  {activeProject.requiredBeddingCm} cm
                </div>
              </div>
              <div>
                <div className="text-xs text-[#687377]">Waiting Period Hold</div>
                <div className="font-mono font-semibold text-[#1C2224] mt-0.5 tabular-nums">
                  {activeProject.defaultHoldHours} hours
                </div>
              </div>
              <div>
                <div className="text-xs text-[#687377]">GPS Geofence Radius</div>
                <div className="font-mono font-semibold text-[#1C2224] mt-0.5 tabular-nums">
                  ±{activeProject.allowedRadiusMeters} metres
                </div>
              </div>
              <div>
                <div className="text-xs text-[#687377]">Assigned Contractor</div>
                <div className="font-medium text-[#1C2224] mt-0.5 text-xs">
                  {activeProject.contractorName}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#687377]">Assigned Site Engineer</div>
                <div className="font-medium text-[#1C2224] mt-0.5 text-xs">
                  {activeProject.engineerName}
                </div>
              </div>
            </div>

            {/* Add Additional Section Form */}
            <form
              onSubmit={handleRegisterSection}
              className="pt-5 border-t border-[#EDE9DF] space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2224]">
                <QrCode className="w-4 h-4 text-[#0F5257]" />
                <span>Register Additional Section in {activeProject.id}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={chainage}
                  onChange={(e) => setChainage(e.target.value)}
                  placeholder="Chainage range"
                  className="rounded border border-[#D5CFC2] px-3 py-2 text-xs font-mono bg-white"
                />
                <input
                  type="text"
                  value={sectionLoc}
                  onChange={(e) => setSectionLoc(e.target.value)}
                  placeholder="Section label"
                  className="rounded border border-[#D5CFC2] px-3 py-2 text-xs bg-white lg:col-span-2"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-medium bg-[#0F5257] text-white hover:bg-[#136268] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Generate ID & QR
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] text-[#525C60]">
                <label className="flex items-center gap-1.5">
                  <span>Lat:</span>
                  <input
                    type="text"
                    value={sectionLat}
                    onChange={(e) => setSectionLat(e.target.value)}
                    className="w-full rounded border border-[#E5E0D5] px-2 py-1 font-mono bg-[#FAF8F4]"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span>Lng:</span>
                  <input
                    type="text"
                    value={sectionLng}
                    onChange={(e) => setSectionLng(e.target.value)}
                    className="w-full rounded border border-[#E5E0D5] px-2 py-1 font-mono bg-[#FAF8F4]"
                  />
                </label>
              </div>
            </form>
          </div>

          {/* Primary Section QR Spotlight */}
          <div className="lg:col-span-4 bg-white border border-[#E5E0D5] rounded-md p-6 flex flex-col items-center justify-between text-center">
            <div>
              <div className="text-xs font-medium text-[#525C60]">
                Section QR Identifier
              </div>
              <div className="font-mono text-lg font-bold text-[#0D3B3E] mt-1">
                {projectSections[0]?.id}
              </div>
              <p className="text-xs text-[#687377] mt-1">
                Printed and mounted beside the trench marker for continuous video freshness capture
              </p>
            </div>
            {projectSections[0] && (
              <div className="my-4">
                <QrCodeDisplay
                  value={projectSections[0].qrPayload}
                  label={projectSections[0].qrPayload}
                  size={156}
                  showActions
                />
              </div>
            )}
            {projectSections[0] && (
              <button
                type="button"
                onClick={() => onOpenSection(projectSections[0].id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5257] hover:underline cursor-pointer"
              >
                Open section workflow
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Registered Sections QR Gallery Table */}
      <section className="bg-white border border-[#E5E0D5] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E0D5]">
          <h3 className="font-display text-base font-bold text-[#1C2224]">
            Registered Sections in {activeProject?.id} ({projectSections.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-[#F8F6F1] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A5458]">
                <th className="px-5 py-2.5">Section ID</th>
                <th className="px-4 py-2.5">Chainage</th>
                <th className="px-4 py-2.5">Location</th>
                <th className="px-4 py-2.5">QR Payload</th>
                <th className="px-4 py-2.5">Progress</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9DF] text-xs">
              {projectSections.map((sec) => {
                const approvedCount = Object.values(sec.stages).filter(
                  (s) => s.status === 'Approved'
                ).length;
                return (
                  <tr key={sec.id} className="hover:bg-[#FAF8F4]">
                    <td className="px-5 py-3 font-mono font-semibold text-[#0D3B3E]">
                      {sec.id}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#4A5458]">
                      {sec.chainageLabel}
                    </td>
                    <td className="px-4 py-3 text-[#1C2224]">{sec.locationLabel}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#525C60]">
                      {sec.qrPayload}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#1C2224]">
                      {approvedCount} / 4 stages approved
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenSection(sec.id)}
                        className="font-medium text-[#0F5257] hover:underline cursor-pointer"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

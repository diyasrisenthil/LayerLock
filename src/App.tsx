import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Menu,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  X,
} from 'lucide-react';
import {
  STAGE_LABELS,
  type ConstructionSection,
  type DemoScenarioId,
  type EvidenceSubmission,
  type InspectionHistoryEvent,
  type LayerLockState,
  type LedgerRecord,
  type NavPage,
  type ProjectRecord,
  type StageKey,
  type ToastNotice,
  type UserRole,
} from './types/layerlock';
import {
  createInitialSeedStateSync,
  hydrateSeedStateWithRealHashes,
} from './data/seedData';
import { generateSimulatedTxId } from './utils/crypto';
import { Sidebar } from './components/Sidebar';
import { DemoScenarioDrawer } from './components/DemoScenarioDrawer';
import { OverviewView } from './views/OverviewView';
import { ProjectRegistrationView } from './views/ProjectRegistrationView';
import { SectionsView } from './views/SectionsView';
import {
  EvidenceSubmissionView,
  type SubmissionPreset,
} from './views/EvidenceSubmissionView';
import { VerificationCentreView } from './views/VerificationCentreView';
import { EngineerApprovalsView } from './views/EngineerApprovalsView';
import { InspectionHistoryView } from './views/InspectionHistoryView';
import { AuthorityAuditView } from './views/AuthorityAuditView';

const STORAGE_KEY = 'layerlock_prototype_state_v1';

const PAGE_TITLES: Record<NavPage, string> = {
  overview: 'Overview',
  registration: 'Project Registration',
  sections: 'Construction Sections',
  submission: 'Evidence Submission',
  verification: 'Verification Centre',
  approvals: 'Engineer Approvals',
  history: 'Inspection History',
  audit: 'Authority Audit',
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

export default function App() {
  const [state, setState] = useState<LayerLockState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LayerLockState;
        if (parsed?.projects?.length && parsed?.sections?.length) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed
    }
    return createInitialSeedStateSync();
  });

  const [role, setRole] = useState<UserRole>('authority');
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  // Deep-link states between views
  const [selectedSectionId, setSelectedSectionId] = useState<string>('SEC-A001');
  const [focusedSubmissionId, setFocusedSubmissionId] = useState<string | undefined>(undefined);
  const [submissionPreset, setSubmissionPreset] = useState<SubmissionPreset | null>(null);
  const [tamperNonce, setTamperNonce] = useState<number>(0);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const pushToast = useCallback(
    (type: ToastNotice['type'], title: string, message: string) => {
      const id = makeId('TST');
      setToasts((prev) => [{ id, type, title, message }, ...prev].slice(0, 3));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5200);
    },
    []
  );

  // Hydrate real SHA-256 & perceptual dHashes on initial boot if seed hashes are pending
  useEffect(() => {
    const needsHydration = state.submissions.some(
      (s) => s.evidenceSha256 === 'seed-pending' || !s.evidenceSha256
    );
    if (!needsHydration) return;

    let cancelled = false;
    hydrateSeedStateWithRealHashes(state).then((hydrated) => {
      if (!cancelled) {
        setState(hydrated);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage whenever state updates (skip if unhydrated placeholder hashes)
  useEffect(() => {
    const ready = state.submissions.every((s) => s.evidenceSha256 !== 'seed-pending');
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors (e.g., very large user-uploaded base64 photos)
    }
  }, [state]);

  const appendHistory = useCallback(
    (prev: LayerLockState, evt: Omit<InspectionHistoryEvent, 'id' | 'timestamp'>): InspectionHistoryEvent[] => {
      return [
        {
          ...evt,
          id: makeId('EVT'),
          timestamp: new Date().toISOString(),
        },
        ...prev.history,
      ];
    },
    []
  );

  const handleResetDemo = useCallback(async () => {
    const fresh = await hydrateSeedStateWithRealHashes(createInitialSeedStateSync());
    setState(fresh);
    setRole('authority');
    setSelectedSectionId('SEC-A001');
    setFocusedSubmissionId(undefined);
    setSubmissionPreset(null);
    setTamperNonce(0);
    setActivePage('overview');
    setDemoOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    pushToast('info', 'Demo Reset', 'Restored initial preloaded projects, sections, and ledger hashes.');
  }, [pushToast]);

  // Project & section creation
  const handleAddProject = (project: ProjectRecord, firstSection: ConstructionSection) => {
    setState((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
      sections: [firstSection, ...prev.sections],
      history: appendHistory(prev, {
        projectId: project.id,
        sectionId: firstSection.id,
        stage: 'registration',
        eventType: 'Project Registered',
        actor: 'Municipal Authority',
        role: 'authority',
        status: 'Info',
        summary: `Registered project ${project.id} (${project.name}) with section ${firstSection.id}.`,
      }),
    }));
    pushToast('success', 'Project Registered', `${project.id} created with QR section ${firstSection.id}.`);
  };

  const handleAddSection = (section: ConstructionSection) => {
    setState((prev) => ({
      ...prev,
      sections: [...prev.sections, section],
      history: appendHistory(prev, {
        projectId: section.projectId,
        sectionId: section.id,
        stage: 'registration',
        eventType: 'Section Registered',
        actor: 'Municipal Authority',
        role: 'authority',
        status: 'Info',
        summary: `Generated section ${section.id} (${section.chainageLabel}) with unique QR code.`,
      }),
    }));
    pushToast('success', 'Section Added', `${section.id} registered with scannable QR code.`);
  };

  // Evidence submission
  const handleSubmitEvidence = (submission: EvidenceSubmission) => {
    setState((prev) => {
      const updatedSections = prev.sections.map((sec) => {
        if (sec.id !== submission.sectionId) return sec;
        const curr = sec.stages[submission.stage];
        // Update status only if not locked, otherwise keep link visible
        return {
          ...sec,
          stages: {
            ...sec.stages,
            [submission.stage]: {
              ...curr,
              status: curr.status === 'Locked' ? 'Locked' : 'Under Review',
              updatedAt: submission.submittedAt,
              latestSubmissionId: submission.id,
            },
          },
        };
      });

      const hasWarnings = submission.verification.overallStatus === 'Warning';
      return {
        ...prev,
        sections: updatedSections,
        submissions: [submission, ...prev.submissions],
        history: appendHistory(prev, {
          projectId: submission.projectId,
          sectionId: submission.sectionId,
          stage: submission.stage,
          eventType: hasWarnings ? 'Verification Flagged' : 'Evidence Submitted',
          actor: submission.submittedBy,
          role: 'contractor',
          status: hasWarnings ? 'Warning' : 'Pending',
          summary: hasWarnings
            ? `${STAGE_LABELS[submission.stage]} submitted with verification warnings (${submission.verification.duplicate.statusLabel}, GPS ${submission.verification.location.distanceMeters} m).`
            : `${STAGE_LABELS[submission.stage]} passed automated checks and reached Engineer Approvals.`,
          submissionId: submission.id,
        }),
      };
    });

    if (submission.verification.overallStatus === 'Warning') {
      pushToast(
        'warning',
        'Verification Warning Flagged',
        `${submission.id} routed to Engineer Approvals with flagged alerts attached.`
      );
    } else {
      pushToast(
        'success',
        'Evidence Verified & Submitted',
        `${submission.id} passed all automated checks and is awaiting Engineer 01.`
      );
    }
  };

  const handleBlockedSubmission = (
    sectionId: string,
    stage: StageKey,
    missingFields: string[]
  ) => {
    const sec = state.sections.find((s) => s.id === sectionId);
    setState((prev) => ({
      ...prev,
      history: appendHistory(prev, {
        projectId: sec?.projectId || 'LL-2027-001',
        sectionId,
        stage,
        eventType: 'Submission Blocked',
        actor: 'LayerLock Auto-Check',
        role: 'contractor',
        status: 'Blocked',
        summary: `Incomplete ${STAGE_LABELS[stage]} submission blocked.`,
        details: `Missing required fields: ${missingFields.join(', ')}.`,
      }),
    }));
    pushToast(
      'error',
      'Submission Blocked',
      `Missing required fields: ${missingFields.join(', ')}.`
    );
  };

  // Engineer Approval
  const handleApproveSubmission = async (submissionId: string) => {
    const target = state.submissions.find((s) => s.id === submissionId);
    if (!target) return;
    const sec = state.sections.find((s) => s.id === target.sectionId);
    const proj = state.projects.find((p) => p.id === target.projectId);
    if (!sec || !proj) return;

    // Enforce stage locking strictly!
    if (target.stage === 'pipe_laying' && sec.stages.bedding.status !== 'Approved') {
      pushToast(
        'error',
        'Stage Locked',
        'Cannot approve Pipe Laying before Bedding receives engineer approval.'
      );
      return;
    }
    if (
      target.stage === 'backfill' &&
      (sec.stages.pipe_laying.status !== 'Approved' ||
        sec.independentInspectionSelected ||
        Boolean(sec.holdEndsAt && sec.holdEndsAt > Date.now()))
    ) {
      pushToast(
        'error',
        'Backfill Locked',
        'Cannot approve Backfill while Pipe Laying is unapproved or an inspection hold is active.'
      );
      return;
    }

    const txId = await generateSimulatedTxId(`${target.id}:approve`);
    const nowIso = new Date().toISOString();
    const maxBlock = state.ledger.reduce((m, r) => Math.max(m, r.blockNumber), 7418950);

    const newLedger: LedgerRecord = {
      id: `LED-${target.id}-${Date.now().toString(36)}`,
      txId,
      blockNumber: maxBlock + 1,
      projectId: target.projectId,
      sectionId: target.sectionId,
      stage: target.stage,
      submissionId: target.id,
      manifestHash: target.manifestHash,
      decision: 'Approved',
      actorName: proj.engineerName,
      actorWallet: proj.engineerWallet,
      timestamp: nowIso,
      networkLabel: 'Simulated Ledger (Prototype)',
      canonicalSnapshot: {
        evidenceSha256: target.evidenceSha256,
        measurements: { ...target.measurements },
        gpsLat: target.gpsLat,
        gpsLng: target.gpsLng,
        sectionId: target.sectionId,
        stage: target.stage,
      },
    };

    setState((prev) => {
      const updatedSubmissions = prev.submissions.map((s) =>
        s.id === submissionId
          ? {
              ...s,
              reviewStatus: 'Approved' as const,
              reviewedBy: proj.engineerName,
              reviewedAt: nowIso,
            }
          : s
      );

      const updatedSections = prev.sections.map((s) => {
        if (s.id !== target.sectionId) return s;
        const nextStages = { ...s.stages };
        nextStages[target.stage] = {
          ...nextStages[target.stage],
          status: 'Approved',
          updatedAt: nowIso,
          latestSubmissionId: target.id,
          approvedBy: proj.engineerName,
        };

        let holdEndsAt = s.holdEndsAt;
        let pipeTop = s.approvedPipeTopLevelCm;

        if (target.stage === 'bedding' && nextStages.pipe_laying.status === 'Locked') {
          nextStages.pipe_laying = { status: 'Pending' };
        } else if (target.stage === 'pipe_laying') {
          if (nextStages.backfill.status === 'Locked') {
            nextStages.backfill = { status: 'Pending' };
          }
          // Start 24h post-approval waiting period
          holdEndsAt = Date.now() + proj.defaultHoldHours * 3600 * 1000;
          pipeTop = target.measurements.pipeTopLevelCm ?? -30;
        } else if (target.stage === 'backfill') {
          nextStages.final_verification = { status: 'Pending' };
        }

        return {
          ...s,
          stages: nextStages,
          holdEndsAt,
          approvedPipeTopLevelCm: pipeTop,
        };
      });

      return {
        ...prev,
        submissions: updatedSubmissions,
        sections: updatedSections,
        ledger: [newLedger, ...prev.ledger],
        history: appendHistory(prev, {
          projectId: target.projectId,
          sectionId: target.sectionId,
          stage: target.stage,
          eventType: 'Stage Approved',
          actor: proj.engineerName,
          role: 'engineer',
          status: 'Approved',
          summary: `${STAGE_LABELS[target.stage]} approved for ${target.sectionId}. Simulated ledger block #${newLedger.blockNumber} recorded.`,
          details:
            target.stage === 'pipe_laying'
              ? `${proj.defaultHoldHours}-hour inspection waiting period started before backfill.`
              : target.stage === 'bedding'
                ? 'Pipe Laying stage unlocked.'
                : 'Ready for Authority Final Verification.',
          submissionId: target.id,
          txId,
        }),
      };
    });

    pushToast(
      'success',
      'Stage Approved & Anchored',
      `${target.sectionId} ${STAGE_LABELS[target.stage]} approved. Next workflow step updated.`
    );
  };

  // Engineer Rejection
  const handleRejectSubmission = async (submissionId: string, reason: string) => {
    const target = state.submissions.find((s) => s.id === submissionId);
    if (!target) return;
    const proj = state.projects.find((p) => p.id === target.projectId);
    const nowIso = new Date().toISOString();
    const txId = await generateSimulatedTxId(`${target.id}:reject`);
    const maxBlock = state.ledger.reduce((m, r) => Math.max(m, r.blockNumber), 7418950);

    const newLedger: LedgerRecord = {
      id: `LED-${target.id}-REJ-${Date.now().toString(36)}`,
      txId,
      blockNumber: maxBlock + 1,
      projectId: target.projectId,
      sectionId: target.sectionId,
      stage: target.stage,
      submissionId: target.id,
      manifestHash: target.manifestHash,
      decision: 'Rejected',
      actorName: proj?.engineerName || 'Engineer 01',
      actorWallet: proj?.engineerWallet || '0x7a3C91E2b4F80D15a6E92B4C71D34F801a9B2E01',
      timestamp: nowIso,
      networkLabel: 'Simulated Ledger (Prototype)',
      canonicalSnapshot: {
        evidenceSha256: target.evidenceSha256,
        measurements: { ...target.measurements },
        gpsLat: target.gpsLat,
        gpsLng: target.gpsLng,
        sectionId: target.sectionId,
        stage: target.stage,
      },
    };

    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) =>
        s.id === submissionId
          ? {
              ...s,
              reviewStatus: 'Rejected' as const,
              reviewedBy: proj?.engineerName || 'Engineer 01',
              reviewedAt: nowIso,
              rejectionReason: reason,
            }
          : s
      ),
      sections: prev.sections.map((s) => {
        if (s.id !== target.sectionId) return s;
        return {
          ...s,
          stages: {
            ...s.stages,
            [target.stage]: {
              ...s.stages[target.stage],
              status: 'Rejected',
              updatedAt: nowIso,
              latestSubmissionId: target.id,
              rejectionReason: reason,
            },
          },
        };
      }),
      ledger: [newLedger, ...prev.ledger],
      history: appendHistory(prev, {
        projectId: target.projectId,
        sectionId: target.sectionId,
        stage: target.stage,
        eventType: 'Stage Rejected',
        actor: proj?.engineerName || 'Engineer 01',
        role: 'engineer',
        status: 'Rejected',
        summary: `${STAGE_LABELS[target.stage]} rejected for ${target.sectionId}.`,
        details: `Reason: ${reason}`,
        submissionId: target.id,
        txId,
      }),
    }));

    pushToast(
      'warning',
      'Stage Rejected',
      `Rejection reason recorded. Contractor may correct and resubmit ${target.sectionId}.`
    );
  };

  // Scenario 5: Attempt to approve backfill while locked
  const handleAttemptLockedBackfill = (sectionId: string) => {
    const sec = state.sections.find((s) => s.id === sectionId);
    if (!sec) return;
    const reason =
      sec.stages.pipe_laying.status !== 'Approved'
        ? `Pipe Laying is currently "${sec.stages.pipe_laying.status}" — must be Approved first.`
        : sec.independentInspectionSelected
          ? 'Random independent inspection hold is active on this section.'
          : 'Post-approval 24-hour waiting period has not elapsed.';

    setState((prev) => ({
      ...prev,
      history: appendHistory(prev, {
        projectId: sec.projectId,
        sectionId: sec.id,
        stage: 'backfill',
        eventType: 'Submission Blocked',
        actor: 'LayerLock Stage Lock',
        role: role,
        status: 'Blocked',
        summary: `Blocked unauthorized attempt to approve Backfill on ${sec.id}.`,
        details: reason,
      }),
    }));

    pushToast('error', 'Stage Lock Blocked Action', `Backfill locked on ${sec.id}: ${reason}`);
  };

  // Fast-forward waiting hold for easy hackathon demonstration
  const handleFastForwardHold = (sectionId: string) => {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? { ...s, holdEndsAt: null, independentInspectionSelected: false }
          : s
      ),
      inspections: prev.inspections.map((i) =>
        i.sectionId === sectionId && i.holdActive
          ? {
              ...i,
              holdActive: false,
              status: 'Passed',
              findings: 'Hold manually fast-forwarded in prototype demo mode.',
            }
          : i
      ),
    }));
    pushToast('info', 'Hold Cleared (Demo)', `${sectionId} is now unlocked for Backfill evidence.`);
  };

  // Random Independent Inspection
  const handleSelectRandomInspection = (specificSectionId?: string) => {
    const eligible = state.sections.filter(
      (s) =>
        s.stages.pipe_laying.status === 'Approved' &&
        s.stages.backfill.status !== 'Approved' &&
        !s.independentInspectionSelected
    );
    const pool = eligible.length > 0 ? eligible : state.sections;
    const chosen = specificSectionId
      ? state.sections.find((s) => s.id === specificSectionId)
      : pool[Math.floor(Math.random() * pool.length)];

    if (!chosen) return;
    const now = new Date();
    const end = new Date(now.getTime() + 24 * 3600 * 1000);
    const newInsp = {
      id: `INSP-2027-${String(state.inspections.length + 15).padStart(3, '0')}`,
      projectId: chosen.projectId,
      sectionId: chosen.id,
      selectedAt: now.toISOString(),
      windowStart: now.toISOString(),
      windowEnd: end.toISOString(),
      inspectorName: 'Independent Audit Cell — Unit 3',
      status: 'Scheduled' as const,
      holdActive: true,
      findings: `Section ${chosen.id} randomly selected for independent field verification. Digital backfill approval is locked during this hold.`,
      mismatchDetected: false,
    };

    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === chosen.id
          ? {
              ...s,
              independentInspectionSelected: true,
              holdEndsAt: s.holdEndsAt || end.getTime(),
            }
          : s
      ),
      inspections: [newInsp, ...prev.inspections],
      history: appendHistory(prev, {
        projectId: chosen.projectId,
        sectionId: chosen.id,
        stage: 'backfill',
        eventType: 'Random Inspection Selected',
        actor: 'Municipal Authority',
        role: 'authority',
        status: 'Warning',
        summary: `${chosen.id} selected for random independent inspection (${newInsp.id}).`,
        details: 'Digital backfill approval locked pending spot-check outcome.',
      }),
    }));

    pushToast(
      'warning',
      'Independent Inspection Active',
      `${chosen.id} locked for random audit (${newInsp.id}).`
    );
  };

  const handleCompleteInspection = (
    inspectionId: string,
    mismatchDetected: boolean,
    findings: string
  ) => {
    const target = state.inspections.find((i) => i.id === inspectionId);
    if (!target) return;

    setState((prev) => ({
      ...prev,
      inspections: prev.inspections.map((i) =>
        i.id === inspectionId
          ? {
              ...i,
              holdActive: mismatchDetected,
              mismatchDetected,
              status: mismatchDetected ? 'Mismatch Flagged' : 'Passed',
              findings,
            }
          : i
      ),
      sections: prev.sections.map((s) =>
        s.id === target.sectionId
          ? {
              ...s,
              independentInspectionSelected: mismatchDetected,
              holdEndsAt: mismatchDetected ? s.holdEndsAt : null,
            }
          : s
      ),
      history: appendHistory(prev, {
        projectId: target.projectId,
        sectionId: target.sectionId,
        stage: 'backfill',
        eventType: 'Independent Inspection Completed',
        actor: 'Independent Audit Cell',
        role: 'authority',
        status: mismatchDetected ? 'Warning' : 'Approved',
        summary: mismatchDetected
          ? `Mismatch flagged on ${target.sectionId} during spot check — hold maintained.`
          : `Independent inspection passed on ${target.sectionId} — backfill hold released.`,
        details: findings,
      }),
    }));

    pushToast(
      mismatchDetected ? 'warning' : 'success',
      mismatchDetected ? 'Mismatch Flagged' : 'Inspection Passed',
      mismatchDetected
        ? `${target.sectionId} remains locked pending remediation.`
        : `${target.sectionId} hold released for backfill stage.`
    );
  };

  const handleFinalVerifySection = (sectionId: string) => {
    const sec = state.sections.find((s) => s.id === sectionId);
    if (!sec) return;
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              stages: {
                ...s.stages,
                final_verification: {
                  status: 'Approved',
                  updatedAt: new Date().toISOString(),
                  approvedBy: 'Municipal Authority',
                },
              },
            }
          : s
      ),
      history: appendHistory(prev, {
        projectId: sec.projectId,
        sectionId: sec.id,
        stage: 'final_verification',
        eventType: 'Final Verification Approved',
        actor: 'Municipal Authority',
        role: 'authority',
        status: 'Approved',
        summary: `Final Authority verification completed for ${sec.id}.`,
      }),
    }));
    pushToast('success', 'Final Verification Approved', `${sectionId} closed with full audit trail.`);
  };

  const handleRecordTamperEvent = (
    ledgerRecord: LedgerRecord,
    recalculatedHash: string,
    fieldDesc: string
  ) => {
    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) =>
        s.id === ledgerRecord.submissionId ? { ...s, isTampered: true } : s
      ),
      history: appendHistory(prev, {
        projectId: ledgerRecord.projectId,
        sectionId: ledgerRecord.sectionId,
        stage: 'audit',
        eventType: 'Tampering Detected',
        actor: 'LayerLock Integrity Check',
        role: 'authority',
        status: 'Rejected',
        summary: `TAMPERING DETECTED on ${ledgerRecord.sectionId} (${STAGE_LABELS[ledgerRecord.stage]}).`,
        details: `Modified ${fieldDesc}. Anchored ${ledgerRecord.manifestHash.slice(0, 12)}… ≠ Recalculated ${recalculatedHash.slice(0, 12)}…`,
        submissionId: ledgerRecord.submissionId,
        txId: ledgerRecord.txId,
      }),
    }));
    pushToast(
      'error',
      'TAMPERING DETECTED',
      `Recalculated SHA-256 hash differs from anchored ledger record ${ledgerRecord.sectionId}.`
    );
  };

  const handleResetTamperFlag = (submissionId: string) => {
    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) =>
        s.id === submissionId ? { ...s, isTampered: false } : s
      ),
    }));
    pushToast('success', 'Original Record Restored', 'Manifest hash matches the simulated ledger again.');
  };

  // Run 6 interactive Demo Scenarios
  const handleRunScenario = (scenario: DemoScenarioId) => {
    setState((prev) => ({ ...prev, activeScenario: scenario }));
    setDemoOpen(false);
    const nonce = Date.now();

    switch (scenario) {
      case 'scenario_1_success':
        setRole('contractor');
        setSubmissionPreset({
          sectionId: 'SEC-A003',
          stage: 'bedding',
          photoMode: 'original',
          gpsMode: 'in_zone',
          nonce,
        });
        setActivePage('submission');
        pushToast(
          'info',
          'Scenario 1 Loaded',
          'Click "Verify & Submit Evidence" to pass all checks and route to Engineer 01.'
        );
        break;

      case 'scenario_2_duplicate':
        setRole('contractor');
        setSubmissionPreset({
          sectionId: 'SEC-A003',
          stage: 'bedding',
          photoMode: 'duplicate',
          gpsMode: 'in_zone',
          nonce,
        });
        setActivePage('submission');
        pushToast(
          'warning',
          'Scenario 2 Loaded',
          'Reused SEC-A001 photo selected. Submit to trigger SHA-256 & perceptual dHash detection.'
        );
        break;

      case 'scenario_3_location':
        setRole('contractor');
        setSubmissionPreset({
          sectionId: 'SEC-A003',
          stage: 'bedding',
          photoMode: 'original',
          gpsMode: 'out_zone',
          nonce,
        });
        setActivePage('submission');
        pushToast(
          'warning',
          'Scenario 3 Loaded',
          'Simulated coordinates ~155 m outside Zone A. Submit to trigger GPS warning.'
        );
        break;

      case 'scenario_4_missing':
        setRole('contractor');
        setSubmissionPreset({
          sectionId: 'SEC-A003',
          stage: 'bedding',
          photoMode: 'original',
          gpsMode: 'in_zone',
          omitMeasurement: true,
          nonce,
        });
        setActivePage('submission');
        pushToast(
          'info',
          'Scenario 4 Loaded',
          'Bedding thickness field intentionally cleared. Submit to confirm completeness blocking.'
        );
        break;

      case 'scenario_5_stage_lock':
        setRole('engineer');
        setSelectedSectionId('SEC-A001');
        setActivePage('sections');
        handleAttemptLockedBackfill('SEC-A001');
        break;

      case 'scenario_6_tamper':
        setRole('authority');
        setActivePage('audit');
        setTamperNonce(nonce);
        break;
    }
  };

  const pendingApprovalCount = useMemo(
    () => state.submissions.filter((s) => s.reviewStatus === 'Pending Review').length,
    [state.submissions]
  );

  const alertCount = useMemo(
    () =>
      state.submissions.filter(
        (s) =>
          !s.verification.duplicate.passed ||
          !s.verification.location.passed ||
          !s.verification.requirements.passed ||
          s.isTampered
      ).length,
    [state.submissions]
  );

  return (
    <div className="min-h-screen flex bg-[#F8F6F1] text-[#1C2224]">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        role={role}
        pendingApprovalCount={pendingApprovalCount}
        alertCount={alertCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E5E0D5] px-4 lg:px-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded text-[#1C2224] hover:bg-[#F2EFE7] cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display font-bold text-[15px] text-[#0D3B3E] hidden sm:inline whitespace-nowrap">
                LayerLock
              </span>
              <span className="text-[#D5CFC2] hidden sm:inline">/</span>
              <span className="text-sm font-medium text-[#1C2224] truncate whitespace-nowrap">
                {PAGE_TITLES[activePage]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Role Switcher */}
            <div className="hidden md:flex items-center p-0.5 rounded-md bg-[#F2EFE7] border border-[#E5E0D5]">
              {(
                [
                  { id: 'authority', label: 'Authority' },
                  { id: 'contractor', label: 'Contractor' },
                  { id: 'engineer', label: 'Engineer' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    role === r.id
                      ? 'bg-white text-[#0D3B3E] shadow-sm'
                      : 'text-[#525C60] hover:text-[#1C2224]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="md:hidden rounded border border-[#D5CFC2] bg-white px-2 py-1.5 text-xs font-medium"
              aria-label="Select user role"
            >
              <option value="authority">Authority</option>
              <option value="contractor">Contractor</option>
              <option value="engineer">Engineer</option>
            </select>

            <button
              type="button"
              onClick={handleResetDemo}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#D5CFC2] text-xs font-medium text-[#4A5458] hover:bg-[#F2EFE7] transition-colors cursor-pointer whitespace-nowrap"
              title="Reset demo dataset"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setDemoOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0D3B3E] text-white text-xs font-semibold hover:bg-[#136268] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-[#F2B705]" />
              <span>Demo Mode</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-7 max-w-[1440px] w-full mx-auto">
          {activePage === 'overview' && (
            <OverviewView
              state={state}
              onNavigate={setActivePage}
              onOpenSection={(id) => {
                setSelectedSectionId(id);
                setActivePage('sections');
              }}
              onOpenDemo={() => setDemoOpen(true)}
              onOpenReview={(subId) => {
                setFocusedSubmissionId(subId);
                setActivePage('approvals');
              }}
            />
          )}

          {activePage === 'registration' && (
            <ProjectRegistrationView
              state={state}
              role={role}
              onAddProject={handleAddProject}
              onAddSection={handleAddSection}
              onOpenSection={(id) => {
                setSelectedSectionId(id);
                setActivePage('sections');
              }}
            />
          )}

          {activePage === 'sections' && (
            <SectionsView
              state={state}
              role={role}
              selectedSectionId={selectedSectionId}
              onSelectSection={setSelectedSectionId}
              onStartSubmission={(secId, st) => {
                setSubmissionPreset({
                  sectionId: secId,
                  stage: st,
                  photoMode: 'original',
                  gpsMode: 'in_zone',
                  nonce: Date.now(),
                });
                setActivePage('submission');
              }}
              onOpenApprovals={(subId) => {
                if (subId) setFocusedSubmissionId(subId);
                setActivePage('approvals');
              }}
              onAttemptLockedBackfill={handleAttemptLockedBackfill}
              onFastForwardHold={handleFastForwardHold}
              onSelectRandomInspection={handleSelectRandomInspection}
            />
          )}

          {activePage === 'submission' && (
            <EvidenceSubmissionView
              state={state}
              preset={submissionPreset}
              onSubmitEvidence={handleSubmitEvidence}
              onBlockedSubmission={handleBlockedSubmission}
              onNavigateToVerification={(subId) => {
                setFocusedSubmissionId(subId);
                setActivePage('verification');
              }}
              onNavigateToApprovals={(subId) => {
                setFocusedSubmissionId(subId);
                setActivePage('approvals');
              }}
            />
          )}

          {activePage === 'verification' && (
            <VerificationCentreView
              state={state}
              initialSubmissionId={focusedSubmissionId}
              onOpenApprovals={(subId) => {
                setFocusedSubmissionId(subId);
                setActivePage('approvals');
              }}
            />
          )}

          {activePage === 'approvals' && (
            <EngineerApprovalsView
              state={state}
              role={role}
              initialSubmissionId={focusedSubmissionId}
              onApproveSubmission={handleApproveSubmission}
              onRejectSubmission={handleRejectSubmission}
              onOpenVerification={(subId) => {
                setFocusedSubmissionId(subId);
                setActivePage('verification');
              }}
            />
          )}

          {activePage === 'history' && (
            <InspectionHistoryView
              state={state}
              onOpenReview={(subId) => {
                setFocusedSubmissionId(subId);
                setActivePage('approvals');
              }}
            />
          )}

          {activePage === 'audit' && (
            <AuthorityAuditView
              state={state}
              autoTriggerTamperNonce={tamperNonce}
              onSelectRandomInspection={handleSelectRandomInspection}
              onCompleteInspection={handleCompleteInspection}
              onFinalVerifySection={handleFinalVerifySection}
              onRecordTamperEvent={handleRecordTamperEvent}
              onResetTamperFlag={handleResetTamperFlag}
            />
          )}
        </main>
      </div>

      {/* Interactive Demo Scenario Drawer */}
      <DemoScenarioDrawer
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        activeScenario={state.activeScenario}
        onRunScenario={handleRunScenario}
        onResetDemo={handleResetDemo}
      />

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-[60] space-y-2 w-full max-w-sm px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => {
          const styles =
            t.type === 'success'
              ? 'border-[#B5E0CE] bg-[#ECFDF5] text-[#11593F]'
              : t.type === 'error'
                ? 'border-[#E5C2BE] bg-[#FDF2F2] text-[#B42318]'
                : t.type === 'warning'
                  ? 'border-[#E6C97A] bg-[#FDF6E2] text-[#6B4B00]'
                  : 'border-[#D5CFC2] bg-white text-[#1C2224]';
          const Icon =
            t.type === 'success'
              ? CheckCircle2
              : t.type === 'error'
                ? XCircle
                : t.type === 'warning'
                  ? AlertTriangle
                  : Info;

          return (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-md border p-3.5 shadow-sm flex items-start gap-2.5 text-xs ${styles}`}
            >
              <Icon className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="font-semibold">{t.title}</div>
                <div className="mt-0.5 opacity-90 leading-snug">{t.message}</div>
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="opacity-60 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

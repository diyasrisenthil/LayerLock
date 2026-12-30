export type UserRole = 'authority' | 'contractor' | 'engineer';

export type NavPage =
  | 'overview'
  | 'registration'
  | 'sections'
  | 'submission'
  | 'verification'
  | 'approvals'
  | 'history'
  | 'audit';

export type StageKey = 'bedding' | 'pipe_laying' | 'backfill' | 'final_verification';

export type StageStatus =
  | 'Locked'
  | 'Pending'
  | 'Submitted'
  | 'Under Review'
  | 'Approved'
  | 'Rejected';

export type DemoScenarioId =
  | 'scenario_1_success'
  | 'scenario_2_duplicate'
  | 'scenario_3_location'
  | 'scenario_4_missing'
  | 'scenario_5_stage_lock'
  | 'scenario_6_tamper';

export interface ProjectRecord {
  id: string;
  name: string;
  locationName: string;
  zoneLat: number;
  zoneLng: number;
  allowedRadiusMeters: number;
  requiredCoverDepthCm: number;
  requiredBeddingCm: number;
  benchmarkRefLabel: string;
  benchmarkLevelCm: number;
  defaultHoldHours: number;
  contractorName: string;
  engineerName: string;
  engineerWallet: string;
  createdAt: string;
}

export interface StageState {
  status: StageStatus;
  updatedAt?: string;
  latestSubmissionId?: string;
  approvedBy?: string;
  rejectionReason?: string;
}

export interface ConstructionSection {
  id: string;
  projectId: string;
  chainageLabel: string;
  locationLabel: string;
  lat: number;
  lng: number;
  qrPayload: string;
  registeredAt: string;
  stages: {
    bedding: StageState;
    pipe_laying: StageState;
    backfill: StageState;
    final_verification: StageState;
  };
  /** Epoch ms when the post-pipe-laying inspection waiting period ends */
  holdEndsAt?: number | null;
  /** Whether the authority selected this section for random independent inspection */
  independentInspectionSelected?: boolean;
  /** Cached pipe-top level from approved pipe laying stage (cm relative to benchmark) */
  approvedPipeTopLevelCm?: number;
}

export interface StageMeasurements {
  beddingThicknessCm?: number;
  trenchDepthCm?: number;
  pipeOuterDiameterCm?: number;
  pipeTopLevelCm?: number;
  expectedCoverCm?: number;
  finishedGroundLevelCm?: number;
  measuredCoverCm?: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface VerificationResult {
  freshEvidence: {
    passed: boolean;
    challengeCode: string;
    sequenceVerified: boolean;
    captureMode: 'camera' | 'simulation' | 'upload';
    note: string;
  };
  location: {
    passed: boolean;
    registeredLat: number;
    registeredLng: number;
    capturedLat: number;
    capturedLng: number;
    distanceMeters: number;
    allowedRadiusMeters: number;
    source: 'browser_gps' | 'simulated_in_zone' | 'simulated_out_zone';
    note: string;
  };
  duplicate: {
    passed: boolean;
    sha256Match: boolean;
    perceptualMatch: boolean;
    matchedSubmissionId?: string;
    matchedSectionId?: string;
    hammingDistance?: number;
    similarityPercent: number;
    sha256Hash: string;
    perceptualHash: string;
    statusLabel: 'Original' | 'Exact Duplicate' | 'Visually Similar';
    note: string;
  };
  completeness: {
    passed: boolean;
    missingFields: string[];
    note: string;
  };
  requirements: {
    passed: boolean;
    checks: Array<{ label: string; expected: string; actual: string; ok: boolean }>;
    note: string;
  };
  overallStatus: 'Passed' | 'Warning' | 'Blocked';
}

export interface EvidenceSubmission {
  id: string;
  projectId: string;
  sectionId: string;
  stage: StageKey;
  attemptNumber: number;
  submittedBy: string;
  submittedAt: string;
  imageUrl: string;
  imageLabel: string;
  videoSequenceConfirmed: boolean;
  challengeCode: string;
  qrScannedValue: string;
  captureMode: 'camera' | 'simulation' | 'upload';
  gpsLat: number;
  gpsLng: number;
  gpsSource: 'browser_gps' | 'simulated_in_zone' | 'simulated_out_zone';
  measurements: StageMeasurements;
  checklist: ChecklistItem[];
  notes: string;
  evidenceSha256: string;
  evidenceDHash: string;
  manifestHash: string;
  verification: VerificationResult;
  reviewStatus: 'Pending Review' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  /** Used in Tamper Detection Lab (Scenario 6) without losing original manifest hash */
  tamperedMeasurements?: StageMeasurements;
  isTampered?: boolean;
}

export interface LedgerRecord {
  id: string;
  txId: string;
  blockNumber: number;
  projectId: string;
  sectionId: string;
  stage: StageKey;
  submissionId: string;
  manifestHash: string;
  decision: 'Approved' | 'Rejected' | 'Final Verified';
  actorName: string;
  actorWallet: string;
  timestamp: string;
  networkLabel: string;
  canonicalSnapshot: {
    evidenceSha256: string;
    measurements: StageMeasurements;
    gpsLat: number;
    gpsLng: number;
    sectionId: string;
    stage: StageKey;
  };
}

export interface IndependentInspection {
  id: string;
  projectId: string;
  sectionId: string;
  selectedAt: string;
  windowStart: string;
  windowEnd: string;
  inspectorName: string;
  status: 'Scheduled' | 'In Progress' | 'Passed' | 'Mismatch Flagged';
  holdActive: boolean;
  findings: string;
  mismatchDetected: boolean;
}

export interface InspectionHistoryEvent {
  id: string;
  timestamp: string;
  projectId: string;
  sectionId: string;
  stage: StageKey | 'registration' | 'audit';
  eventType:
    | 'Project Registered'
    | 'Section Registered'
    | 'Evidence Submitted'
    | 'Verification Passed'
    | 'Verification Flagged'
    | 'Submission Blocked'
    | 'Stage Approved'
    | 'Stage Rejected'
    | 'Hold Started'
    | 'Random Inspection Selected'
    | 'Independent Inspection Completed'
    | 'Ledger Entry Recorded'
    | 'Tampering Detected'
    | 'Final Verification Approved';
  actor: string;
  role: UserRole;
  status: 'Approved' | 'Rejected' | 'Warning' | 'Blocked' | 'Pending' | 'Info';
  summary: string;
  details?: string;
  submissionId?: string;
  txId?: string;
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message: string;
}

export interface LayerLockState {
  projects: ProjectRecord[];
  sections: ConstructionSection[];
  submissions: EvidenceSubmission[];
  ledger: LedgerRecord[];
  inspections: IndependentInspection[];
  history: InspectionHistoryEvent[];
  activeScenario?: DemoScenarioId | null;
}

export const STAGE_ORDER: StageKey[] = [
  'bedding',
  'pipe_laying',
  'backfill',
  'final_verification',
];

export const STAGE_LABELS: Record<StageKey, string> = {
  bedding: 'Bedding',
  pipe_laying: 'Pipe Laying',
  backfill: 'Backfill',
  final_verification: 'Final Verification',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  authority: 'Government Authority',
  contractor: 'Contractor',
  engineer: 'Site Engineer',
};

export const EVIDENCE_ASSETS = {
  bedding: '/src/assets/images/evidence_bedding_gravel_1798606529727.jpg',
  pipeLaying: '/src/assets/images/evidence_pipe_laying_1798606529589.jpg',
  pipeAlternate: '/src/assets/images/evidence_pipe_alternate_1798606530580.jpg',
  backfill: '/src/assets/images/evidence_backfill_surface_1798606530292.jpg',
  overviewHero: '/src/assets/images/overview_trench_site_1798606530780.jpg',
};

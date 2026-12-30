import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Video,
  VideoOff,
  MapPin,
  RefreshCw,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Lock,
  ArrowRight,
} from 'lucide-react';
import {
  EVIDENCE_ASSETS,
  STAGE_LABELS,
  type ChecklistItem,
  type EvidenceSubmission,
  type LayerLockState,
  type StageKey,
  type StageMeasurements,
  type VerificationResult,
} from '../types/layerlock';
import {
  computeManifestHash,
  computePerceptualDHash,
  createCompressedVariant,
  generateChallengeCode,
  hammingDistanceHex,
  haversineDistanceMeters,
  sha256ImageUrl,
  similarityFromHamming,
} from '../utils/crypto';
import { EvidenceImage } from '../components/EvidenceImage';
import { StatusText } from '../components/StatusText';

export interface SubmissionPreset {
  sectionId: string;
  stage: StageKey;
  photoMode: 'original' | 'duplicate' | 'similar';
  gpsMode: 'in_zone' | 'out_zone';
  omitMeasurement?: boolean;
  nonce: number;
}

interface EvidenceSubmissionViewProps {
  state: LayerLockState;
  preset?: SubmissionPreset | null;
  onSubmitEvidence: (submission: EvidenceSubmission) => void;
  onBlockedSubmission: (sectionId: string, stage: StageKey, missingFields: string[]) => void;
  onNavigateToVerification: (submissionId: string) => void;
  onNavigateToApprovals: (submissionId: string) => void;
}

const DEFAULT_CHECKLISTS: Record<'bedding' | 'pipe_laying' | 'backfill', ChecklistItem[]> = {
  bedding: [
    { id: 'c1', label: 'Trench base cleared of debris and standing water', checked: true },
    { id: 'c2', label: 'Granular bedding compacted in uniform lift', checked: true },
    { id: 'c3', label: 'Measuring tape zero-mark aligned to trench base', checked: true },
  ],
  pipe_laying: [
    { id: 'p1', label: 'Pipe joint gasket seated and pressure-aligned', checked: true },
    { id: 'p2', label: 'Pipe-top level recorded against fixed benchmark reference', checked: true },
    { id: 'p3', label: 'No trench wall sloughing or pipe deflection observed', checked: true },
  ],
  backfill: [
    { id: 'b1', label: 'Backfill compacted in 15 cm lifts without sharp rock', checked: true },
    { id: 'b2', label: 'Finished ground level measured against fixed benchmark', checked: true },
    { id: 'b3', label: 'Required waiting period elapsed with no open inspection hold', checked: true },
  ],
};

export const EvidenceSubmissionView: React.FC<EvidenceSubmissionViewProps> = ({
  state,
  preset,
  onSubmitEvidence,
  onBlockedSubmission,
  onNavigateToVerification,
  onNavigateToApprovals,
}) => {
  const [sectionId, setSectionId] = useState(preset?.sectionId || 'SEC-A003');
  const [stage, setStage] = useState<'bedding' | 'pipe_laying' | 'backfill'>(
    (preset?.stage && preset.stage !== 'final_verification' ? preset.stage : 'bedding')
  );
  const [qrInput, setQrInput] = useState('');
  const [challengeCode, setChallengeCode] = useState(generateChallengeCode());
  const [sequenceConfirmed, setSequenceConfirmed] = useState(true);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [captureMode, setCaptureMode] = useState<'camera' | 'simulation' | 'upload'>('simulation');

  // Evidence media & duplicate test cases
  const [photoCase, setPhotoCase] = useState<'original' | 'duplicate' | 'similar' | 'upload'>('original');
  const [imageUrl, setImageUrl] = useState<string>(EVIDENCE_ASSETS.pipeAlternate);
  const [imageLabel, setImageLabel] = useState('Original site photograph');
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false);

  // GPS state
  const [gpsMode, setGpsMode] = useState<'simulated_in_zone' | 'simulated_out_zone' | 'browser_gps'>(
    'simulated_in_zone'
  );
  const [gpsLat, setGpsLat] = useState<number>(12.97169);
  const [gpsLng, setGpsLng] = useState<number>(77.59468);
  const [gpsMessage, setGpsMessage] = useState('');

  // Measurements
  const [beddingThickness, setBeddingThickness] = useState('10');
  const [trenchDepth, setTrenchDepth] = useState('60');
  const [pipeDiameter, setPipeDiameter] = useState('20');
  const [pipeTopLevel, setPipeTopLevel] = useState('-30');
  const [finishedGroundLevel, setFinishedGroundLevel] = useState('2');
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(DEFAULT_CHECKLISTS.bedding);

  // Outcome preview
  const [isChecking, setIsChecking] = useState(false);
  const [lastResult, setLastResult] = useState<{
    submission?: EvidenceSubmission;
    verification: VerificationResult;
    blocked: boolean;
  } | null>(null);

  const section = state.sections.find((s) => s.id === sectionId) || state.sections[0];
  const project = state.projects.find((p) => p.id === section?.projectId);

  // Sync QR & checklist when section/stage changes
  useEffect(() => {
    if (section) {
      setQrInput(section.qrPayload);
      if (gpsMode === 'simulated_in_zone') {
        setGpsLat(Number((section.lat + 0.00004).toFixed(5)));
        setGpsLng(Number((section.lng + 0.00005).toFixed(5)));
      }
      if (typeof section.approvedPipeTopLevelCm === 'number') {
        setPipeTopLevel(String(section.approvedPipeTopLevelCm));
      }
    }
  }, [sectionId]);

  useEffect(() => {
    setChecklist(DEFAULT_CHECKLISTS[stage].map((c) => ({ ...c })));
  }, [stage]);

  // Apply demo scenario preset when triggered
  useEffect(() => {
    if (!preset) return;
    setSectionId(preset.sectionId);
    const st = preset.stage === 'final_verification' ? 'bedding' : preset.stage;
    setStage(st);
    setChallengeCode(generateChallengeCode());
    setSequenceConfirmed(true);
    setLastResult(null);

    const targetSec = state.sections.find((s) => s.id === preset.sectionId);
    const targetProj = state.projects.find((p) => p.id === targetSec?.projectId);
    if (targetSec && targetProj) {
      setQrInput(targetSec.qrPayload);
      if (preset.gpsMode === 'out_zone') {
        setGpsMode('simulated_out_zone');
        setGpsLat(Number((targetProj.zoneLat + 0.00138).toFixed(5)));
        setGpsLng(Number((targetProj.zoneLng + 0.00042).toFixed(5)));
      } else {
        setGpsMode('simulated_in_zone');
        setGpsLat(Number((targetProj.zoneLat + 0.00008).toFixed(5)));
        setGpsLng(Number((targetProj.zoneLng + 0.00006).toFixed(5)));
      }
    }

    if (preset.omitMeasurement) {
      setBeddingThickness('');
      setTrenchDepth('');
      setFinishedGroundLevel('');
    } else {
      setBeddingThickness('10');
      setTrenchDepth('60');
      setPipeDiameter('20');
      setPipeTopLevel('-30');
      setFinishedGroundLevel('2');
    }

    applyPhotoPreset(preset.photoMode, st);
  }, [preset?.nonce]);

  // Cleanup webcam on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const applyPhotoPreset = async (
    mode: 'original' | 'duplicate' | 'similar',
    forStage: 'bedding' | 'pipe_laying' | 'backfill' = stage
  ) => {
    setPhotoCase(mode);
    setCaptureMode('simulation');
    setIsPreparingPhoto(true);
    try {
      if (mode === 'original') {
        const src =
          forStage === 'backfill' ? EVIDENCE_ASSETS.backfill : EVIDENCE_ASSETS.pipeAlternate;
        setImageUrl(src);
        setImageLabel('Original field photograph (unique asset)');
      } else if (mode === 'duplicate') {
        // Reuses exact image bytes from SUB-A001-BED-1 to guarantee SHA-256 + dHash hit
        setImageUrl(EVIDENCE_ASSETS.bedding);
        setImageLabel('Reused identical file (matches SEC-A001 Bedding)');
      } else {
        // Creates a genuinely re-compressed JPEG via Canvas: new SHA-256, high dHash similarity!
        const compressed = await createCompressedVariant(EVIDENCE_ASSETS.bedding, 0.45, 0.72);
        setImageUrl(compressed);
        setImageLabel('Re-compressed JPEG copy of SEC-A001 Bedding (tests perceptual dHash)');
      }
    } finally {
      setIsPreparingPhoto(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoCase('upload');
        setCaptureMode('upload');
        setImageUrl(reader.result);
        setImageLabel(`Uploaded file: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStartCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setCameraError(
        'Browser camera access was unavailable or denied. Continue using the labelled simulation capture fallback below.'
      );
      setCameraActive(false);
    }
  };

  const handleStopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setImageUrl(dataUrl);
    setImageLabel(`Live camera frame (${challengeCode})`);
    setCaptureMode('camera');
    setPhotoCase('upload');
    handleStopCamera();
  };

  const handleUseBrowserGps = () => {
    setGpsMessage('Requesting device geolocation…');
    if (!navigator.geolocation) {
      setGpsMessage('Geolocation not supported in this browser; using simulated coordinates.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsMode('browser_gps');
        setGpsLat(Number(pos.coords.latitude.toFixed(5)));
        setGpsLng(Number(pos.coords.longitude.toFixed(5)));
        setGpsMessage(
          `Acquired live device GPS (±${Math.round(pos.coords.accuracy)} m accuracy).`
        );
      },
      () => {
        setGpsMessage(
          'Location permission denied. Using clearly labelled simulated coordinates.'
        );
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const setSimulatedGps = (mode: 'simulated_in_zone' | 'simulated_out_zone') => {
    if (!project) return;
    setGpsMode(mode);
    setGpsMessage('');
    if (mode === 'simulated_in_zone') {
      setGpsLat(Number((project.zoneLat + 0.00009).toFixed(5)));
      setGpsLng(Number((project.zoneLng + 0.00007).toFixed(5)));
    } else {
      setGpsLat(Number((project.zoneLat + 0.00138).toFixed(5)));
      setGpsLng(Number((project.zoneLng + 0.00042).toFixed(5)));
    }
  };

  // Calculations
  const calcExpectedCover =
    trenchDepth !== '' && beddingThickness !== '' && pipeDiameter !== ''
      ? Number(trenchDepth) - Number(beddingThickness) - Number(pipeDiameter)
      : null;

  const calcMeasuredCover =
    finishedGroundLevel !== '' && pipeTopLevel !== ''
      ? Number(finishedGroundLevel) - Number(pipeTopLevel)
      : null;

  const currentDistance = project
    ? haversineDistanceMeters(project.zoneLat, project.zoneLng, gpsLat, gpsLng)
    : 0;

  const isStageLocked =
    section &&
    ((stage === 'pipe_laying' && section.stages.bedding.status !== 'Approved') ||
      (stage === 'backfill' &&
        (section.stages.pipe_laying.status !== 'Approved' ||
          Boolean(section.independentInspectionSelected) ||
          Boolean(section.holdEndsAt && section.holdEndsAt > Date.now()))));

  const runVerificationAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!section || !project) return;
    setIsChecking(true);

    try {
      // 1. Completeness verification
      const missingFields: string[] = [];
      if (!qrInput.trim()) missingFields.push('Section QR code');
      if (!imageUrl) missingFields.push('Evidence photograph / frame');
      if (!sequenceConfirmed) missingFields.push('Continuous video sequence confirmation');
      if (checklist.some((c) => !c.checked)) missingFields.push('Mandatory checklist items');

      if (stage === 'bedding') {
        if (beddingThickness.trim() === '' || Number.isNaN(Number(beddingThickness))) {
          missingFields.push('Bedding thickness (cm)');
        }
      } else if (stage === 'pipe_laying') {
        if (trenchDepth.trim() === '') missingFields.push('Trench depth (cm)');
        if (beddingThickness.trim() === '') missingFields.push('Bedding thickness (cm)');
        if (pipeDiameter.trim() === '') missingFields.push('Pipe outer diameter (cm)');
        if (pipeTopLevel.trim() === '') missingFields.push('Pipe-top level (cm)');
      } else if (stage === 'backfill') {
        if (finishedGroundLevel.trim() === '') missingFields.push('Finished ground level (cm)');
        if (pipeTopLevel.trim() === '') missingFields.push('Pipe-top level reference (cm)');
      }

      // 2. Real SHA-256 + Real perceptual dHash
      const [sha256, dHash] = await Promise.all([
        sha256ImageUrl(imageUrl),
        computePerceptualDHash(imageUrl),
      ]);

      // Check against existing submissions
      let exactMatchSub: EvidenceSubmission | undefined;
      let closestPerceptualSub: EvidenceSubmission | undefined;
      let minHamming = 64;

      for (const existing of state.submissions) {
        if (existing.evidenceSha256 === sha256) {
          exactMatchSub = existing;
        }
        if (existing.evidenceDHash && existing.evidenceDHash !== 'seed-pending') {
          const dist = hammingDistanceHex(dHash, existing.evidenceDHash);
          if (dist < minHamming) {
            minHamming = dist;
            closestPerceptualSub = existing;
          }
        }
      }

      const similarityPercent = exactMatchSub ? 100 : similarityFromHamming(minHamming);
      const perceptualHit = !exactMatchSub && similarityPercent >= 82 && closestPerceptualSub;

      const duplicateStatus: 'Original' | 'Exact Duplicate' | 'Visually Similar' = exactMatchSub
        ? 'Exact Duplicate'
        : perceptualHit
          ? 'Visually Similar'
          : 'Original';

      // 3. Location check
      const distMeters = haversineDistanceMeters(
        project.zoneLat,
        project.zoneLng,
        gpsLat,
        gpsLng
      );
      const locationPassed = distMeters <= project.allowedRadiusMeters;

      // 4. Requirement validation
      const checks: Array<{ label: string; expected: string; actual: string; ok: boolean }> = [];
      let measurements: StageMeasurements = {};

      if (stage === 'bedding') {
        const b = Number(beddingThickness);
        if (!Number.isNaN(b) && beddingThickness.trim() !== '') {
          measurements = { beddingThicknessCm: b };
          checks.push({
            label: 'Bedding thickness',
            expected: `≥ ${project.requiredBeddingCm} cm`,
            actual: `${b} cm`,
            ok: b >= project.requiredBeddingCm,
          });
        }
      } else if (stage === 'pipe_laying') {
        const t = Number(trenchDepth);
        const b = Number(beddingThickness);
        const d = Number(pipeDiameter);
        const pTop = Number(pipeTopLevel);
        const exp = t - b - d;
        measurements = {
          trenchDepthCm: t,
          beddingThicknessCm: b,
          pipeOuterDiameterCm: d,
          pipeTopLevelCm: pTop,
          expectedCoverCm: exp,
        };
        checks.push({
          label: 'Expected cover depth',
          expected: `≥ ${project.requiredCoverDepthCm} cm`,
          actual: `${exp} cm`,
          ok: exp >= project.requiredCoverDepthCm,
        });
        checks.push({
          label: 'Bedding thickness',
          expected: `≥ ${project.requiredBeddingCm} cm`,
          actual: `${b} cm`,
          ok: b >= project.requiredBeddingCm,
        });
      } else {
        const fgl = Number(finishedGroundLevel);
        const pTop = Number(pipeTopLevel);
        const cov = fgl - pTop;
        measurements = {
          finishedGroundLevelCm: fgl,
          pipeTopLevelCm: pTop,
          measuredCoverCm: cov,
        };
        checks.push({
          label: 'Measured cover depth',
          expected: `≥ ${project.requiredCoverDepthCm} cm`,
          actual: `${cov} cm`,
          ok: cov >= project.requiredCoverDepthCm,
        });
      }

      const reqPassed = checks.length > 0 && checks.every((c) => c.ok);
      const dupPassed = duplicateStatus === 'Original';

      const verification: VerificationResult = {
        freshEvidence: {
          passed: sequenceConfirmed,
          challengeCode,
          sequenceVerified: sequenceConfirmed,
          captureMode,
          note: sequenceConfirmed
            ? `Continuous sequence confirmed with code ${challengeCode}.`
            : 'Continuous video sequence was not confirmed.',
        },
        location: {
          passed: locationPassed,
          registeredLat: project.zoneLat,
          registeredLng: project.zoneLng,
          capturedLat: gpsLat,
          capturedLng: gpsLng,
          distanceMeters: distMeters,
          allowedRadiusMeters: project.allowedRadiusMeters,
          source: gpsMode,
          note: locationPassed
            ? `Within permitted ${project.allowedRadiusMeters} m corridor (${distMeters} m from center).`
            : `OUT OF ZONE: ${distMeters} m from registered project center (limit ${project.allowedRadiusMeters} m).`,
        },
        duplicate: {
          passed: dupPassed,
          sha256Match: Boolean(exactMatchSub),
          perceptualMatch: Boolean(perceptualHit),
          matchedSubmissionId: exactMatchSub?.id || (perceptualHit ? closestPerceptualSub?.id : undefined),
          matchedSectionId: exactMatchSub?.sectionId || (perceptualHit ? closestPerceptualSub?.sectionId : undefined),
          hammingDistance: exactMatchSub ? 0 : minHamming,
          similarityPercent: exactMatchSub ? 100 : perceptualHit ? similarityPercent : Math.min(similarityPercent, 68),
          sha256Hash: sha256,
          perceptualHash: dHash,
          statusLabel: duplicateStatus,
          note: exactMatchSub
            ? `Identical SHA-256 file hash matches ${exactMatchSub.id} (${exactMatchSub.sectionId}).`
            : perceptualHit && closestPerceptualSub
              ? `SHA-256 differs (re-compressed/edited), but perceptual dHash is ${similarityPercent}% similar (Hamming ${minHamming}/64) to ${closestPerceptualSub.id}!`
              : `Original photo — unique SHA-256 and perceptual dHash (closest distance ${minHamming}/64).`,
        },
        completeness: {
          passed: missingFields.length === 0,
          missingFields,
          note:
            missingFields.length === 0
              ? 'All mandatory fields, measurements, and checklist items completed.'
              : `Submission blocked — missing: ${missingFields.join(', ')}.`,
        },
        requirements: {
          passed: reqPassed,
          checks,
          note: reqPassed
            ? 'Measurements comply with configured project requirements.'
            : 'One or more measurements fall below configured project specifications.',
        },
        overallStatus:
          missingFields.length > 0
            ? 'Blocked'
            : !locationPassed || !dupPassed || !reqPassed
              ? 'Warning'
              : 'Passed',
      };

      // Block incomplete submission
      if (missingFields.length > 0) {
        onBlockedSubmission(section.id, stage, missingFields);
        setLastResult({ verification, blocked: true });
        return;
      }

      // Compute canonical manifest hash
      const manifestHash = await computeManifestHash({
        evidenceSha256: sha256,
        measurements,
        gpsLat,
        gpsLng,
        sectionId: section.id,
        stage,
      });

      const priorAttempts = state.submissions.filter(
        (s) => s.sectionId === section.id && s.stage === stage
      ).length;

      const stageCode =
        stage === 'bedding' ? 'BED' : stage === 'pipe_laying' ? 'PIP' : 'BF';
      const newSub: EvidenceSubmission = {
        id: `SUB-${section.id.replace('SEC-', '')}-${stageCode}-${priorAttempts + 1}`,
        projectId: project.id,
        sectionId: section.id,
        stage,
        attemptNumber: priorAttempts + 1,
        submittedBy: project.contractorName,
        submittedAt: new Date().toISOString(),
        imageUrl,
        imageLabel,
        videoSequenceConfirmed: sequenceConfirmed,
        challengeCode,
        qrScannedValue: qrInput.trim(),
        captureMode,
        gpsLat,
        gpsLng,
        gpsSource: gpsMode,
        measurements,
        checklist: checklist.map((c) => ({ ...c })),
        notes: notes.trim() || `${STAGE_LABELS[stage]} evidence submission (${imageLabel}).`,
        evidenceSha256: sha256,
        evidenceDHash: dHash,
        manifestHash,
        verification,
        reviewStatus: 'Pending Review',
      };

      onSubmitEvidence(newSub);
      setLastResult({ submission: newSub, verification, blocked: false });
      setChallengeCode(generateChallengeCode());
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1C2224]">
          Evidence Submission
        </h1>
        <p className="text-sm text-[#525C60] mt-1">
          Capture fresh location-linked evidence. Automated checks run before the record reaches the Site Engineer.
        </p>
      </div>

      <form onSubmit={runVerificationAndSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Evidence Capture & Inputs */}
        <div className="lg:col-span-7 space-y-5">
          {/* Section & Stage selection */}
          <div className="bg-white border border-[#E5E0D5] rounded-md p-5 space-y-4">
            <h2 className="font-display text-sm font-bold text-[#1C2224]">
              1. Identify Section & Stage
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#4A5458]">Construction Section</span>
                <select
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                  className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono bg-white"
                >
                  {state.sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} · {s.locationLabel}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#4A5458]">Construction Stage</span>
                <select
                  value={stage}
                  onChange={(e) =>
                    setStage(e.target.value as 'bedding' | 'pipe_laying' | 'backfill')
                  }
                  className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm bg-white"
                >
                  <option value="bedding">Stage 1 · Bedding</option>
                  <option value="pipe_laying">Stage 2 · Pipe Laying</option>
                  <option value="backfill">Stage 3 · Backfill</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">
                Scanned Section QR Payload
              </span>
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-xs font-mono bg-[#FAF8F4]"
              />
            </label>
            {isStageLocked && (
              <div className="rounded border border-[#E6C97A] bg-[#FDF6E2] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#6B4B00]">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Note: This stage is currently locked in the workflow for {section.id}. You can still preview checks here or unlock it in Construction Sections.
                </span>
              </div>
            )}
          </div>

          {/* Fresh Evidence & Camera */}
          <div className="bg-white border border-[#E5E0D5] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-sm font-bold text-[#1C2224]">
                2. Fresh Evidence & Duplicate Test Cases
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#525C60]">Challenge code:</span>
                <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-[#FDF6E2] border border-[#E6C97A] text-[#1C2224]">
                  {challengeCode}
                </span>
                <button
                  type="button"
                  onClick={() => setChallengeCode(generateChallengeCode())}
                  className="p-1.5 rounded border border-[#D5CFC2] hover:bg-[#F2EFE7] cursor-pointer"
                  title="Generate fresh challenge code"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#4A5458]" />
                </button>
              </div>
            </div>

            <div className="rounded border border-[#E5E0D5] bg-[#F8F6F1] px-3.5 py-2.5 text-xs text-[#4A5458]">
              Required continuous video sequence:{' '}
              <span className="font-semibold text-[#1C2224]">
                Section QR code → Random code ({challengeCode}) → Measuring tape
              </span>
            </div>

            {/* Demo Photo Test Case Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => applyPhotoPreset('original')}
                className={`px-3 py-2 rounded border text-xs font-medium text-left transition-colors cursor-pointer ${
                  photoCase === 'original'
                    ? 'bg-[#0D3B3E] text-white border-[#0D3B3E]'
                    : 'bg-white text-[#1C2224] border-[#D5CFC2] hover:bg-[#F2EFE7]'
                }`}
              >
                <div>1. Original Photo</div>
                <div className={`text-[10px] mt-0.5 ${photoCase === 'original' ? 'text-[#C8DADA]' : 'text-[#687377]'}`}>
                  Passes SHA-256 & dHash
                </div>
              </button>
              <button
                type="button"
                onClick={() => applyPhotoPreset('duplicate')}
                className={`px-3 py-2 rounded border text-xs font-medium text-left transition-colors cursor-pointer ${
                  photoCase === 'duplicate'
                    ? 'bg-[#B42318] text-white border-[#B42318]'
                    : 'bg-white text-[#1C2224] border-[#D5CFC2] hover:bg-[#F2EFE7]'
                }`}
              >
                <div>2. Reused Identical</div>
                <div className={`text-[10px] mt-0.5 ${photoCase === 'duplicate' ? 'text-[#FADBD8]' : 'text-[#687377]'}`}>
                  Exact SHA-256 match
                </div>
              </button>
              <button
                type="button"
                onClick={() => applyPhotoPreset('similar')}
                className={`px-3 py-2 rounded border text-xs font-medium text-left transition-colors cursor-pointer ${
                  photoCase === 'similar'
                    ? 'bg-[#9A6700] text-white border-[#9A6700]'
                    : 'bg-white text-[#1C2224] border-[#D5CFC2] hover:bg-[#F2EFE7]'
                }`}
              >
                <div>3. Compressed Copy</div>
                <div className={`text-[10px] mt-0.5 ${photoCase === 'similar' ? 'text-[#FDEBD0]' : 'text-[#687377]'}`}>
                  New SHA-256, dHash hit
                </div>
              </button>
            </div>

            {/* Camera / Preview Container */}
            <div className="space-y-2.5">
              <div className="relative rounded-md overflow-hidden border border-[#E5E0D5] bg-[#1C2224]">
                {cameraActive ? (
                  <video ref={videoRef} className="w-full h-56 object-cover" playsInline muted />
                ) : (
                  <EvidenceImage
                    src={imageUrl}
                    alt={imageLabel}
                    className="w-full h-56 object-cover"
                  />
                )}
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/75 to-transparent px-3.5 py-2.5 flex items-center justify-between text-xs text-white">
                  <span className="truncate">{isPreparingPhoto ? 'Preparing image variant…' : imageLabel}</span>
                  <span className="font-mono text-[10px] uppercase shrink-0 ml-2 text-[#F2B705]">
                    {cameraActive ? 'Live Camera' : captureMode === 'upload' ? 'Uploaded File' : 'Simulation Capture'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={handleStartCamera}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D5CFC2] bg-white text-xs font-medium text-[#1C2224] hover:bg-[#F2EFE7] cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5 text-[#0F5257]" />
                    Open Browser Camera
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCaptureFrame}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0D3B3E] text-white text-xs font-medium cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Capture Frame
                    </button>
                    <button
                      type="button"
                      onClick={handleStopCamera}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D5CFC2] bg-white text-xs font-medium text-[#4A5458] cursor-pointer"
                    >
                      <VideoOff className="w-3.5 h-3.5" />
                      Stop Camera
                    </button>
                  </>
                )}

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D5CFC2] bg-white text-xs font-medium text-[#1C2224] hover:bg-[#F2EFE7] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#0F5257]" />
                  <span>Upload Image File</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {cameraError && (
                <p className="text-xs text-[#9A6700]">{cameraError}</p>
              )}
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#1C2224] cursor-pointer">
              <input
                type="checkbox"
                checked={sequenceConfirmed}
                onChange={(e) => setSequenceConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-[#D5CFC2] accent-[#0D3B3E]"
              />
              <span>
                I confirm the continuous capture showed the section QR code, random challenge code ({challengeCode}), and measuring tape in one take.
              </span>
            </label>
          </div>

          {/* Location Verification */}
          <div className="bg-white border border-[#E5E0D5] rounded-md p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#1C2224]">
                3. Location Verification (50 m Threshold)
              </h2>
              <StatusText
                status={
                  project && currentDistance <= project.allowedRadiusMeters
                    ? 'Passed'
                    : 'Warning'
                }
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleUseBrowserGps}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D5CFC2] bg-white text-xs font-medium text-[#1C2224] hover:bg-[#F2EFE7] cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#0F5257]" />
                Use Browser GPS
              </button>
              <button
                type="button"
                onClick={() => setSimulatedGps('simulated_in_zone')}
                className={`px-3 py-1.5 rounded text-xs font-medium border cursor-pointer ${
                  gpsMode === 'simulated_in_zone'
                    ? 'bg-[#0D3B3E] text-white border-[#0D3B3E]'
                    : 'bg-white text-[#1C2224] border-[#D5CFC2] hover:bg-[#F2EFE7]'
                }`}
              >
                Simulate In-Zone (~12 m)
              </button>
              <button
                type="button"
                onClick={() => setSimulatedGps('simulated_out_zone')}
                className={`px-3 py-1.5 rounded text-xs font-medium border cursor-pointer ${
                  gpsMode === 'simulated_out_zone'
                    ? 'bg-[#B42318] text-white border-[#B42318]'
                    : 'bg-white text-[#1C2224] border-[#D5CFC2] hover:bg-[#F2EFE7]'
                }`}
              >
                Simulate Out-of-Zone (~155 m)
              </button>
            </div>

            {gpsMessage && <p className="text-xs text-[#525C60]">{gpsMessage}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#F8F6F1] border border-[#E5E0D5] rounded p-3">
              <div>
                <div className="text-[#687377]">Registered Project Zone</div>
                <div className="font-mono text-[#1C2224] mt-0.5 tabular-nums">
                  {project?.zoneLat.toFixed(5)}, {project?.zoneLng.toFixed(5)}
                </div>
              </div>
              <div>
                <div className="text-[#687377]">
                  Captured ({gpsMode === 'browser_gps' ? 'Device GPS' : 'Simulated'})
                </div>
                <div className="font-mono text-[#1C2224] mt-0.5 tabular-nums">
                  {gpsLat.toFixed(5)}, {gpsLng.toFixed(5)}
                </div>
              </div>
              <div>
                <div className="text-[#687377]">Distance from Center</div>
                <div
                  className={`font-mono font-bold mt-0.5 tabular-nums ${
                    project && currentDistance <= project.allowedRadiusMeters
                      ? 'text-[#156E4F]'
                      : 'text-[#B42318]'
                  }`}
                >
                  {currentDistance} m (limit {project?.allowedRadiusMeters} m)
                </div>
              </div>
            </div>
          </div>

          {/* Measurements & Checklist */}
          <div className="bg-white border border-[#E5E0D5] rounded-md p-5 space-y-4">
            <h2 className="font-display text-sm font-bold text-[#1C2224]">
              4. Stage Measurements & Mandatory Checklist
            </h2>

            {stage === 'bedding' && (
              <label className="block max-w-xs">
                <span className="text-xs font-medium text-[#4A5458]">
                  Bedding Thickness (cm) * · Min {project?.requiredBeddingCm} cm
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={beddingThickness}
                  onChange={(e) => setBeddingThickness(e.target.value)}
                  placeholder="Enter thickness in cm"
                  className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
                />
              </label>
            )}

            {stage === 'pipe_laying' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-[#4A5458]">Trench Depth (cm) *</span>
                    <input
                      type="number"
                      value={trenchDepth}
                      onChange={(e) => setTrenchDepth(e.target.value)}
                      className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#4A5458]">Bedding (cm) *</span>
                    <input
                      type="number"
                      value={beddingThickness}
                      onChange={(e) => setBeddingThickness(e.target.value)}
                      className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#4A5458]">Pipe OD (cm) *</span>
                    <input
                      type="number"
                      value={pipeDiameter}
                      onChange={(e) => setPipeDiameter(e.target.value)}
                      className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#4A5458]">Pipe-Top Level (cm) *</span>
                    <input
                      type="number"
                      value={pipeTopLevel}
                      onChange={(e) => setPipeTopLevel(e.target.value)}
                      className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
                    />
                  </label>
                </div>
                <div className="rounded border border-[#E5E0D5] bg-[#F8F6F1] px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#4A5458]">
                    Expected cover = Trench depth − Bedding thickness − Pipe diameter:{' '}
                    <span className="font-mono text-[#1C2224]">
                      {trenchDepth || '?'} − {beddingThickness || '?'} − {pipeDiameter || '?'} ={' '}
                      <strong>{calcExpectedCover ?? '—'} cm</strong>
                    </span>
                  </span>
                  {calcExpectedCover !== null && project && (
                    <StatusText
                      status={
                        calcExpectedCover >= project.requiredCoverDepthCm ? 'Passed' : 'Warning'
                      }
                    />
                  )}
                </div>
              </div>
            )}

            {stage === 'backfill' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                  <label className="block">
                    <span className="text-xs font-medium text-[#4A5458]">
                      Finished Ground Level (cm vs BM) *
                    </span>
                    <input
                      type="number"
                      value={finishedGroundLevel}
                      onChange={(e) => setFinishedGroundLevel(e.target.value)}
                      className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#4A5458]">
                      Pipe-Top Level (cm vs BM) *
                    </span>
                    <input
                      type="number"
                      value={pipeTopLevel}
                      onChange={(e) => setPipeTopLevel(e.target.value)}
                      className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-sm font-mono tabular-nums bg-white"
                    />
                  </label>
                </div>
                <div className="rounded border border-[#E5E0D5] bg-[#F8F6F1] px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#4A5458]">
                    Cover depth = Finished ground level − Pipe-top level:{' '}
                    <span className="font-mono text-[#1C2224]">
                      {finishedGroundLevel || '?'} − ({pipeTopLevel || '?'}) ={' '}
                      <strong>{calcMeasuredCover ?? '—'} cm</strong>
                    </span>
                  </span>
                  {calcMeasuredCover !== null && project && (
                    <StatusText
                      status={
                        calcMeasuredCover >= project.requiredCoverDepthCm ? 'Passed' : 'Warning'
                      }
                    />
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[#F0ECE3]">
              {checklist.map((item) => (
                <label key={item.id} className="flex items-start gap-2.5 text-xs text-[#1C2224] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() =>
                      setChecklist((prev) =>
                        prev.map((c) => (c.id === item.id ? { ...c, checked: !c.checked } : c))
                      )
                    }
                    className="mt-0.5 rounded accent-[#0D3B3E]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#4A5458]">Contractor Remarks (optional)</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add compaction, bench mark, or site condition notes…"
                className="mt-1 w-full rounded border border-[#D5CFC2] px-3 py-2 text-xs bg-white"
              />
            </label>

            <button
              type="submit"
              disabled={isChecking || isPreparingPhoto}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded text-sm font-medium bg-[#0D3B3E] text-white hover:bg-[#136268] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isChecking ? 'Running SHA-256 & Verification Checks…' : 'Verify & Submit Evidence'}
            </button>
          </div>
        </div>

        {/* Right: Live Verification Outcome Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E5E0D5] rounded-md p-5 lg:sticky lg:top-20 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDE9DF]">
              <h2 className="font-display text-base font-bold text-[#1C2224]">
                Automated Verification Output
              </h2>
              {lastResult && (
                <StatusText status={lastResult.verification.overallStatus} />
              )}
            </div>

            {!lastResult ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-sm font-medium text-[#1C2224]">
                  Ready to verify submission
                </p>
                <p className="text-xs text-[#687377] max-w-xs mx-auto leading-relaxed">
                  Submitting runs five checks in real time: freshness challenge, GPS Haversine distance, real SHA-256 + 64-bit perceptual dHash duplicate detection, completeness, and spec compliance.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {lastResult.blocked && (
                  <div className="rounded border border-[#F3C8C4] bg-[#FDF2F2] p-3.5 text-[#B42318] flex items-start gap-2">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Submission Blocked</div>
                      <p className="mt-0.5 leading-relaxed">
                        {lastResult.verification.completeness.note}
                      </p>
                    </div>
                  </div>
                )}

                {!lastResult.blocked && lastResult.verification.overallStatus === 'Warning' && (
                  <div className="rounded border border-[#E6C97A] bg-[#FDF6E2] p-3.5 text-[#6B4B00] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Routed with Verification Warnings</div>
                      <p className="mt-0.5 leading-relaxed">
                        Submission recorded and sent to Site Engineer with flagged warnings attached.
                      </p>
                    </div>
                  </div>
                )}

                {!lastResult.blocked && lastResult.verification.overallStatus === 'Passed' && (
                  <div className="rounded border border-[#B5E0CE] bg-[#ECFDF5] p-3.5 text-[#156E4F] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">All Automated Checks Passed</div>
                      <p className="mt-0.5 leading-relaxed">
                        Evidence package sent to Site Engineer approval queue.
                      </p>
                    </div>
                  </div>
                )}

                {/* Individual Check Rows */}
                <div className="divide-y divide-[#EDE9DF] border-t border-b border-[#EDE9DF]">
                  {[
                    {
                      title: 'Fresh Evidence',
                      passed: lastResult.verification.freshEvidence.passed,
                      note: lastResult.verification.freshEvidence.note,
                    },
                    {
                      title: 'Location Verification',
                      passed: lastResult.verification.location.passed,
                      note: lastResult.verification.location.note,
                    },
                    {
                      title: 'Duplicate Detection',
                      passed: lastResult.verification.duplicate.passed,
                      note: lastResult.verification.duplicate.note,
                    },
                    {
                      title: 'Completeness',
                      passed: lastResult.verification.completeness.passed,
                      note: lastResult.verification.completeness.note,
                    },
                    {
                      title: 'Requirement Validation',
                      passed: lastResult.verification.requirements.passed,
                      note: lastResult.verification.requirements.note,
                    },
                  ].map((chk) => (
                    <div key={chk.title} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1C2224]">{chk.title}</span>
                        <StatusText status={chk.passed ? 'Passed' : 'Warning'} />
                      </div>
                      <p className="text-[#525C60] mt-1 leading-relaxed">{chk.note}</p>
                    </div>
                  ))}
                </div>

                {/* Live Hashes */}
                <div className="bg-[#F8F6F1] border border-[#E5E0D5] rounded p-3 space-y-2 font-mono text-[11px]">
                  <div>
                    <div className="text-[#687377] font-sans text-[10px]">Evidence SHA-256</div>
                    <div className="text-[#1C2224] break-all">
                      {lastResult.verification.duplicate.sha256Hash}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#687377] font-sans text-[10px]">Perceptual dHash (64-bit)</div>
                    <div className="text-[#0F5257] break-all">
                      {lastResult.verification.duplicate.perceptualHash}
                    </div>
                  </div>
                </div>

                {lastResult.submission && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigateToVerification(lastResult.submission!.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#D5CFC2] text-xs font-medium text-[#1C2224] hover:bg-[#F2EFE7] cursor-pointer"
                    >
                      Open Hash Comparison
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateToApprovals(lastResult.submission!.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#0F5257] text-white text-xs font-medium hover:bg-[#136268] cursor-pointer"
                    >
                      Go to Engineer Approvals
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};

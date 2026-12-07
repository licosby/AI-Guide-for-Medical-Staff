import React, { useMemo, useState } from 'react';
import {
  Shield,
  Cpu,
  Flame,
  Cloud,
  CheckCircle2,
  XCircle,
  MessageSquarePlus,
  FileCheck2,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Plus,
  History,
  Wrench,
  Lock,
} from 'lucide-react';
import {
  AuditEvent,
  AuditPackageExport,
  ComplianceFinding,
  CompliancePresetId,
  ComplianceSeverity,
  FrameworkCategory,
  HumanReviewState,
  HumanVerificationStatus,
  SystemPostureInputs,
} from '../types/edgeCompliance';
import {
  COMPLIANCE_PRESETS,
  DISMISSAL_JUSTIFICATION_TEMPLATES,
  FRAMEWORK_DESCRIPTIONS,
} from '../data/edgeComplianceMockData';
import {
  analyzeCustomSystemInput,
  buildAuditPackage,
  evaluateEdgeCompliance,
} from '../services/edgeComplianceEngine';
import { ConfidenceGauge } from './ConfidenceGauge';
import { AuditPackageModal } from './AuditPackageModal';

interface EdgeHardwareComplianceProps {
  onSelectView?: (view: string) => void;
}

const PRESET_ORDER: CompliancePresetId[] = [
  'standard-enterprise',
  'hp-wolf-edge',
  'high-risk-physical',
];

const SEVERITY_STYLES: Record<ComplianceSeverity, string> = {
  Critical: 'bg-red-50 text-red-800 border-red-200',
  High: 'bg-orange-50 text-orange-800 border-orange-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  Low: 'bg-blue-50 text-blue-800 border-blue-200',
};

function formatTimeLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const EdgeHardwareCompliance: React.FC<EdgeHardwareComplianceProps> = () => {
  // 1. Active Preset State (defaults to HP Wolf Edge & Endpoint AI)
  const [selectedPresetId, setSelectedPresetId] =
    useState<CompliancePresetId>('hp-wolf-edge');

  // 2. Per-preset posture inputs so switching presets remembers configurations
  const [posturesByPreset, setPosturesByPreset] = useState<
    Record<CompliancePresetId, SystemPostureInputs>
  >({
    'standard-enterprise': { ...COMPLIANCE_PRESETS['standard-enterprise'].defaultPosture },
    'hp-wolf-edge': { ...COMPLIANCE_PRESETS['hp-wolf-edge'].defaultPosture },
    'high-risk-physical': { ...COMPLIANCE_PRESETS['high-risk-physical'].defaultPosture },
  });

  // 3. Custom system checks added by user per preset
  const [customFindingsByPreset, setCustomFindingsByPreset] = useState<
    Record<CompliancePresetId, ComplianceFinding[]>
  >({
    'standard-enterprise': [],
    'hp-wolf-edge': [],
    'high-risk-physical': [],
  });
  const [customCheckInput, setCustomCheckInput] = useState('');

  // 4. Human-in-the-loop verification state keyed by finding ID
  const [reviews, setReviews] = useState<Record<string, HumanReviewState>>({});

  // Inline editors for dismissal justification & remediation notes
  const [dismissingFindingId, setDismissingFindingId] = useState<string | null>(null);
  const [dismissDraft, setDismissDraft] = useState('');
  const [dismissError, setDismissError] = useState<string | null>(null);

  const [notingFindingId, setNotingFindingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteOwnerDraft, setNoteOwnerDraft] = useState('');

  // 5. Filtering, search, and interactive confidence threshold
  const [frameworkFilter, setFrameworkFilter] = useState<'All' | FrameworkCategory>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | ComplianceSeverity>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | HumanVerificationStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(80);

  // 6. Live Audit Trail & Export Modal state
  const [auditTrail, setAuditTrail] = useState<AuditEvent[]>([
    {
      id: 'evt-init',
      timestamp: formatTimeLabel(),
      actor: 'System Governance Engine',
      action: 'PRESET_CHANGED',
      detail: 'Initialized HP Wolf Edge & Endpoint AI compliance baseline.',
    },
  ]);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [generatedAuditPackage, setGeneratedAuditPackage] =
    useState<AuditPackageExport | null>(null);

  const activePreset = COMPLIANCE_PRESETS[selectedPresetId];
  const activePosture = posturesByPreset[selectedPresetId];
  const activeCustomFindings = customFindingsByPreset[selectedPresetId];

  // Dynamically compute full list of findings for current preset + posture + custom checks
  const allFindings = useMemo(
    () => evaluateEdgeCompliance(activePreset, activePosture, activeCustomFindings),
    [activePreset, activePosture, activeCustomFindings]
  );

  // Filtered view for checklist display
  const filteredFindings = useMemo(() => {
    return allFindings.filter((item) => {
      const reviewStatus = reviews[item.id]?.status || 'pending';
      if (frameworkFilter !== 'All' && item.framework !== frameworkFilter) return false;
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && reviewStatus !== statusFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.frameworkClause.toLowerCase().includes(q) ||
          item.recommendedMitigation.toLowerCase().includes(q) ||
          item.affectedAsset.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [allFindings, reviews, frameworkFilter, severityFilter, statusFilter, searchQuery]);

  // Summary metrics
  const summaryStats = useMemo(() => {
    let approved = 0;
    let dismissed = 0;
    let pending = 0;
    let belowConfidence = 0;

    const byFramework: Record<FrameworkCategory, number> = {
      'NIST AI RMF 1.0': 0,
      'ISO/IEC 42001': 0,
      'Hardware & Firmware Privacy': 0,
    };

    allFindings.forEach((f) => {
      byFramework[f.framework] += 1;
      const st = reviews[f.id]?.status || 'pending';
      if (st === 'approved') approved += 1;
      else if (st === 'dismissed') dismissed += 1;
      else pending += 1;

      if (f.confidenceScore < confidenceThreshold) belowConfidence += 1;
    });

    const avgConfidence =
      allFindings.length > 0
        ? Math.round(
            allFindings.reduce((acc, f) => acc + f.confidenceScore, 0) / allFindings.length
          )
        : 0;

    return {
      total: allFindings.length,
      approved,
      dismissed,
      pending,
      belowConfidence,
      avgConfidence,
      byFramework,
    };
  }, [allFindings, reviews, confidenceThreshold]);

  // Helper to append an audit log entry
  const logAuditEvent = (event: Omit<AuditEvent, 'id' | 'timestamp'>) => {
    setAuditTrail((prev) => [
      {
        ...event,
        id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: formatTimeLabel(),
      },
      ...prev,
    ]);
  };

  // Switch active compliance preset
  const handleSelectPreset = (presetId: CompliancePresetId) => {
    if (presetId === selectedPresetId) return;
    setSelectedPresetId(presetId);
    setDismissingFindingId(null);
    setNotingFindingId(null);
    logAuditEvent({
      actor: posturesByPreset[presetId].reviewerName,
      action: 'PRESET_CHANGED',
      detail: `Switched compliance preset to ${COMPLIANCE_PRESETS[presetId].name}.`,
    });
  };

  // Update a posture field or hardware control toggle
  const updatePosture = <K extends keyof SystemPostureInputs>(
    field: K,
    value: SystemPostureInputs[K]
  ) => {
    setPosturesByPreset((prev) => ({
      ...prev,
      [selectedPresetId]: {
        ...prev[selectedPresetId],
        [field]: value,
      },
    }));
  };

  // Submit custom system check text to map against frameworks
  const handleRunCustomCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCheckInput.trim()) return;

    const newFinding = analyzeCustomSystemInput(
      customCheckInput,
      activePreset,
      activePosture
    );
    setCustomFindingsByPreset((prev) => ({
      ...prev,
      [selectedPresetId]: [newFinding, ...prev[selectedPresetId]],
    }));
    logAuditEvent({
      actor: activePosture.reviewerName,
      action: 'CUSTOM_SCAN',
      findingId: newFinding.id,
      findingTitle: newFinding.title,
      detail: `Mapped custom check to ${newFinding.frameworkClause} (${newFinding.severity}).`,
    });
    setCustomCheckInput('');
  };

  // Human-in-the-loop: Approve Finding
  const handleApproveFinding = (finding: ComplianceFinding) => {
    const timestamp = formatTimeLabel();
    setReviews((prev) => ({
      ...prev,
      [finding.id]: {
        status: 'approved',
        reviewedBy: activePosture.reviewerName,
        reviewedAt: timestamp,
        dismissalJustification: undefined,
        remediationNotes: prev[finding.id]?.remediationNotes || [],
      },
    }));
    if (dismissingFindingId === finding.id) {
      setDismissingFindingId(null);
      setDismissDraft('');
      setDismissError(null);
    }
    logAuditEvent({
      actor: activePosture.reviewerName,
      action: 'APPROVED',
      findingId: finding.id,
      findingTitle: finding.title,
      detail: `Approved finding [${finding.severity}] ${finding.frameworkClause} for active remediation.`,
    });
  };

  // Human-in-the-loop: Open / Confirm Override / Dismiss with Justification
  const handleConfirmDismiss = (finding: ComplianceFinding) => {
    if (dismissDraft.trim().length < 10) {
      setDismissError('Please enter a justification of at least 10 characters for the audit log.');
      return;
    }
    const timestamp = formatTimeLabel();
    setReviews((prev) => ({
      ...prev,
      [finding.id]: {
        status: 'dismissed',
        reviewedBy: activePosture.reviewerName,
        reviewedAt: timestamp,
        dismissalJustification: dismissDraft.trim(),
        remediationNotes: prev[finding.id]?.remediationNotes || [],
      },
    }));
    logAuditEvent({
      actor: activePosture.reviewerName,
      action: 'DISMISSED',
      findingId: finding.id,
      findingTitle: finding.title,
      detail: `Overridden / dismissed with rationale: "${dismissDraft.trim()}"`,
    });
    setDismissingFindingId(null);
    setDismissDraft('');
    setDismissError(null);
  };

  // Human-in-the-loop: Add Remediation Note
  const handleSaveRemediationNote = (finding: ComplianceFinding) => {
    if (!noteDraft.trim()) return;
    const timestamp = formatTimeLabel();
    const newNote = {
      id: `note-${Date.now()}`,
      author: activePosture.reviewerName,
      timestamp,
      text: noteDraft.trim(),
      ownerTag: noteOwnerDraft.trim() || undefined,
    };
    setReviews((prev) => ({
      ...prev,
      [finding.id]: {
        status: prev[finding.id]?.status || 'pending',
        reviewedBy: prev[finding.id]?.reviewedBy,
        reviewedAt: prev[finding.id]?.reviewedAt,
        dismissalJustification: prev[finding.id]?.dismissalJustification,
        remediationNotes: [...(prev[finding.id]?.remediationNotes || []), newNote],
      },
    }));
    logAuditEvent({
      actor: activePosture.reviewerName,
      action: 'REMEDIATION_NOTE',
      findingId: finding.id,
      findingTitle: finding.title,
      detail: `Added remediation note${newNote.ownerTag ? ` (${newNote.ownerTag})` : ''}: "${newNote.text}"`,
    });
    setNotingFindingId(null);
    setNoteDraft('');
    setNoteOwnerDraft('');
  };

  // Reopen a reviewed finding back to pending
  const handleReopenFinding = (finding: ComplianceFinding) => {
    setReviews((prev) => ({
      ...prev,
      [finding.id]: {
        status: 'pending',
        remediationNotes: prev[finding.id]?.remediationNotes || [],
      },
    }));
    logAuditEvent({
      actor: activePosture.reviewerName,
      action: 'REOPENED',
      findingId: finding.id,
      findingTitle: finding.title,
      detail: `Reopened finding ${finding.frameworkClause} for further human review.`,
    });
  };

  // Generate Audit Package (Print-Ready HTML + SIEM JSON)
  const handleGenerateAuditPackage = () => {
    const pkg = buildAuditPackage(
      activePreset,
      activePosture,
      allFindings,
      reviews,
      auditTrail
    );
    setGeneratedAuditPackage(pkg);
    setIsAuditModalOpen(true);
  };

  const getPresetIcon = (id: CompliancePresetId) => {
    if (id === 'hp-wolf-edge') return <Shield className="w-5 h-5" />;
    if (id === 'high-risk-physical') return <Flame className="w-5 h-5" />;
    return <Cloud className="w-5 h-5" />;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      {/* Page Header & Preset Dropdown */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-blue-700">Enterprise Hardware &amp; Fleet Governance</span>
              <span aria-hidden="true">·</span>
              <span>NIST AI RMF 1.0</span>
              <span aria-hidden="true">·</span>
              <span>ISO/IEC 42001</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              HP Wolf &amp; Edge Hardware Compliance
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              Evaluate enterprise AI endpoints, on-device NPU workloads, and cyber-physical systems with human-in-the-loop verification and SIEM-ready audit packages.
            </p>
          </div>

          {/* Primary Actions: Preset Dropdown + Generate Audit Package */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="compliance-preset-select"
                className="text-[11px] font-semibold text-slate-500"
              >
                Compliance Preset Profile
              </label>
              <select
                id="compliance-preset-select"
                value={selectedPresetId}
                onChange={(e) => handleSelectPreset(e.target.value as CompliancePresetId)}
                className="bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer min-w-[240px]"
              >
                {PRESET_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {COMPLIANCE_PRESETS[id].name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleGenerateAuditPackage}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:mt-4 bg-[#2054b0] hover:bg-[#19438e] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>Generate Audit Package</span>
            </button>
          </div>
        </div>

        {/* 3 Interactive Preset Cards Toggle */}
        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100"
          role="radiogroup"
          aria-label="Hardware Compliance Preset Selector"
        >
          {PRESET_ORDER.map((id) => {
            const preset = COMPLIANCE_PRESETS[id];
            const isSelected = id === selectedPresetId;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectPreset(id)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-blue-50/60 border-blue-600 ring-1 ring-blue-600/20'
                    : 'bg-slate-50/60 border-slate-200 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#2054b0] text-white'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {getPresetIcon(id)}
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'text-blue-700' : 'text-slate-500'
                    }`}
                  >
                    {isSelected ? 'Active Preset' : preset.environmentTag}
                  </span>
                </div>

                <div>
                  <h2 className="text-sm font-bold text-slate-900">{preset.name}</h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {preset.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* System Posture Configuration + Custom Framework Mapping Check */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Fleet & Hardware Security Posture */}
        <section className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-blue-600" />
                <span>Endpoint &amp; Hardware Posture Controls</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Toggle hardware isolation and Zero-Trust safeguards to evaluate live compliance impact.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {activePreset.environmentTag}
            </span>
          </div>

          {/* Workload Context Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Target AI Workload
              </label>
              <input
                type="text"
                value={activePosture.workloadName}
                onChange={(e) => updatePosture('workloadName', e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Fleet / Device Scope
              </label>
              <input
                type="text"
                value={activePosture.fleetScope}
                onChange={(e) => updatePosture('fleetScope', e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Human Verifier (HCAI)
              </label>
              <input
                type="text"
                value={activePosture.reviewerName}
                onChange={(e) => updatePosture('reviewerName', e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>
          </div>

          {/* Interactive Hardware Security Posture Toggles */}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {[
              {
                key: 'firmwareAttestationEnabled' as const,
                title: 'Hardware Firmware Root-of-Trust Attestation (BIOS / TPM 2.0)',
                desc: 'Verifies signed UEFI boot quotes before decrypting local AI weights.',
              },
              {
                key: 'npuEnclaveIsolation' as const,
                title: 'On-Device NPU Enclave Memory Isolation',
                desc: 'Isolates local inference tensors from host OS memory and swap files.',
              },
              {
                key: 'zeroTrustDlpActive' as const,
                title: 'Zero-Trust Endpoint DLP & Prompt Scrubbing',
                desc: 'Redacts regulated PII, credentials, and proprietary CAD IP at the edge.',
              },
              {
                key: 'cloudTelemetryEgressRestricted' as const,
                title: 'Restricted Telemetry Egress (mTLS Internal SIEM Only)',
                desc: 'Blocks unapproved external model telemetry or shadow SaaS sync.',
              },
              {
                key: 'hardwareKillSwitchVerified' as const,
                title: 'Physical / Thermal Hardware Safety Interlock Verified',
                desc: 'Confirms independent PLC thermal cutoff for 3D printing / physical cells.',
              },
            ].map((toggle) => {
              const checked = activePosture[toggle.key];
              return (
                <div
                  key={toggle.key}
                  className="px-4 py-3 flex items-center justify-between gap-4 bg-white hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{toggle.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{toggle.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => updatePosture(toggle.key, !checked)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                      checked ? 'bg-[#2054b0]' : 'bg-slate-300'
                    }`}
                  >
                    <span className="sr-only">Toggle {toggle.title}</span>
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                        checked ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Custom System Check Mapper + Preset Architecture Highlights */}
        <section className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-blue-600" />
                <span>Map Custom Hardware or System Check</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Describe an observed endpoint behavior, firmware gap, or thermal anomaly to map it to NIST AI RMF 1.0, ISO/IEC 42001, and Hardware Privacy clauses.
              </p>
            </div>

            <form onSubmit={handleRunCustomCheck} className="space-y-3">
              <textarea
                rows={3}
                value={customCheckInput}
                onChange={(e) => setCustomCheckInput(e.target.value)}
                placeholder="e.g., Unverified USB diagnostic port left active on MJF thermal vision edge node..."
                className="w-full p-3 text-xs text-slate-900 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCustomCheckInput(
                      selectedPresetId === 'high-risk-physical'
                        ? 'Thermal camera firmware update bypassed TPM signature verification on 3D print cell #09.'
                        : selectedPresetId === 'hp-wolf-edge'
                          ? 'NPU prompt cache retains unredacted PII after user lock-screen timeout on field laptops.'
                          : 'Third-party SaaS copilot plugin transmits internal audit logs outside EU residency region.'
                    )
                  }
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                >
                  Insert sample check
                </button>
                <button
                  type="submit"
                  disabled={!customCheckInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2054b0] hover:bg-[#19438e] disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Map &amp; Add Finding</span>
                </button>
              </div>
            </form>
          </div>

          {/* Preset Architecture Scope Summary */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Active Preset Governance Scope</span>
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">{activePreset.description}</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {activePreset.architectureHighlights.map((highlight, idx) => (
                <li
                  key={idx}
                  className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-medium"
                >
                  {highlight}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* KPI & Framework Mapping Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500 block">Flagged Controls</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {summaryStats.total}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {summaryStats.pending} pending
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500 block">Human Verified</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {summaryStats.approved}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              approved · {summaryStats.dismissed} dismissed
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500 block">NIST AI RMF 1.0</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {summaryStats.byFramework['NIST AI RMF 1.0']}
            </span>
            <span className="text-xs text-slate-500">Govern · Map · Measure · Manage</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500 block">ISO/IEC 42001</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {summaryStats.byFramework['ISO/IEC 42001']}
            </span>
            <span className="text-xs text-slate-500">AIMS Annex A</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-slate-500 block">Hardware &amp; Firmware</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-blue-700 font-mono tabular-nums">
              {summaryStats.byFramework['Hardware & Firmware Privacy']}
            </span>
            <span className="text-xs text-slate-500">Zero-Trust &amp; DLP</span>
          </div>
        </div>
      </div>

      {/* Filter Bar & Interactive Confidence Review Threshold */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Framework Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                'All',
                'NIST AI RMF 1.0',
                'ISO/IEC 42001',
                'Hardware & Firmware Privacy',
              ] as const
            ).map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() => setFrameworkFilter(fw)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  frameworkFilter === fw
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fw === 'All' ? `All Frameworks (${summaryStats.total})` : fw}
              </button>
            ))}
          </div>

          {/* Search + Severity + Status Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search clause, asset, mitigation..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as 'All' | ComplianceSeverity)
              }
              className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Moderate">Moderate</option>
              <option value="Low">Low</option>
            </select>

            <select
              aria-label="Filter by review status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | HumanVerificationStatus)
              }
              className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
            >
              <option value="All">All Review States</option>
              <option value="pending">Pending Verification</option>
              <option value="approved">Approved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>
        </div>

        {/* Interactive Human-in-the-Loop Confidence Threshold Calibration Slider */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <SlidersHorizontal className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="font-semibold">HCAI Confidence Escalation Threshold:</span>
            <span className="font-mono tabular-nums font-bold text-slate-900">
              {confidenceThreshold}%
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-slate-500">
              {summaryStats.belowConfidence} of {summaryStats.total} findings require priority human review
            </span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-64">
            <span className="text-[11px] font-mono text-slate-400">60%</span>
            <input
              type="range"
              min={60}
              max={95}
              step={1}
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
              aria-label="Human verification confidence threshold"
              className="flex-1 accent-[#2054b0] cursor-pointer"
            />
            <span className="text-[11px] font-mono text-slate-400">95%</span>
          </div>
        </div>
      </div>

      {/* Compliance Checklist & Human-in-the-Loop Verification Cards */}
      <div className="space-y-4">
        {filteredFindings.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center space-y-2">
            <p className="text-sm font-bold text-slate-900">
              No compliance findings match the active filters
            </p>
            <p className="text-xs text-slate-500">
              Try clearing your search query or switching back to All Frameworks and All Severities.
            </p>
            <button
              type="button"
              onClick={() => {
                setFrameworkFilter('All');
                setSeverityFilter('All');
                setStatusFilter('All');
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredFindings.map((finding) => {
            const review = reviews[finding.id] || {
              status: 'pending' as HumanVerificationStatus,
              remediationNotes: [],
            };
            const isDismissOpen = dismissingFindingId === finding.id;
            const isNoteOpen = notingFindingId === finding.id;

            return (
              <article
                key={finding.id}
                className={`bg-white rounded-2xl p-5 sm:p-6 border transition-all space-y-4 ${
                  review.status === 'approved'
                    ? 'border-emerald-300 shadow-xs'
                    : review.status === 'dismissed'
                      ? 'border-slate-200 bg-slate-50/50'
                      : 'border-slate-200 shadow-xs'
                }`}
              >
                {/* Top Metadata Row: Severity Tag + Framework Clause + Review Status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold tracking-wide ${
                        SEVERITY_STYLES[finding.severity]
                      }`}
                    >
                      {finding.severity}
                    </span>

                    <span className="font-mono text-xs font-bold text-slate-900">
                      {finding.frameworkClause}
                    </span>

                    <span className="text-slate-300" aria-hidden="true">·</span>

                    <span
                      className="text-slate-600 font-medium"
                      title={FRAMEWORK_DESCRIPTIONS[finding.framework].scope}
                    >
                      {finding.framework}
                    </span>

                    {finding.nistFunction && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-500">
                          NIST Function: <strong className="text-slate-700">{finding.nistFunction}</strong>
                        </span>
                      </>
                    )}

                    {finding.isDynamicCheck && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-blue-700 font-semibold">Live Posture Check</span>
                      </>
                    )}
                  </div>

                  {/* Verification State Indicator */}
                  <div className="flex items-center gap-2 text-xs shrink-0">
                    {review.status === 'approved' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approved ({review.reviewedAt})</span>
                      </span>
                    )}
                    {review.status === 'dismissed' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                        <XCircle className="w-4 h-4 text-slate-500" />
                        <span>Overridden / Dismissed ({review.reviewedAt})</span>
                      </span>
                    )}
                    {review.status === 'pending' && (
                      <span className="font-semibold text-amber-700">
                        Pending Human Verification
                      </span>
                    )}
                  </div>
                </div>

                {/* Main Finding Body + Interactive Confidence Gauge */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left 7 Columns: Risk Details & Hardware Mitigation */}
                  <div className="lg:col-span-7 space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{finding.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        {finding.summary}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>
                        <strong className="text-slate-700">Asset:</strong> {finding.affectedAsset}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="text-slate-700">Hardware Layer:</strong>{' '}
                        {finding.hardwareContext}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 font-mono bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
                      Telemetry: {finding.telemetrySignal}
                    </div>

                    {/* Recommended Hardware / Edge Mitigation Action */}
                    <div className="p-3.5 bg-blue-50/50 border border-blue-200/80 rounded-xl space-y-1">
                      <span className="text-xs font-bold text-blue-950 block">
                        Recommended Edge / Hardware Mitigation Action
                      </span>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {finding.recommendedMitigation}
                      </p>
                    </div>

                    {/* Dismissal Justification Box (when overridden) */}
                    {review.status === 'dismissed' && review.dismissalJustification && (
                      <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-1">
                        <span className="text-xs font-bold text-amber-900 block">
                          Override / Dismissal Justification ({review.reviewedBy})
                        </span>
                        <p className="text-xs text-amber-950 leading-relaxed">
                          {review.dismissalJustification}
                        </p>
                      </div>
                    )}

                    {/* Saved Remediation Notes */}
                    {review.remediationNotes.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <span className="text-xs font-bold text-slate-800 block">
                          Remediation Notes ({review.remediationNotes.length})
                        </span>
                        <div className="space-y-1.5">
                          {review.remediationNotes.map((note) => (
                            <div
                              key={note.id}
                              className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1"
                            >
                              <p className="text-slate-800">{note.text}</p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                <span>{note.author}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{note.timestamp}</span>
                                {note.ownerTag && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-blue-700">
                                      {note.ownerTag}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right 5 Columns: Interactive Confidence / Uncertainty Gauge */}
                  <div className="lg:col-span-5">
                    <ConfidenceGauge
                      confidenceScore={finding.confidenceScore}
                      uncertaintyMargin={finding.uncertaintyMargin}
                      factors={finding.confidenceFactors}
                      reviewThreshold={confidenceThreshold}
                    />
                  </div>
                </div>

                {/* Human-in-the-Loop (HCAI) Verification Action Bar */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApproveFinding(finding)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        review.status === 'approved'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-300'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {review.status === 'approved' ? 'Finding Approved' : 'Approve Finding'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setNotingFindingId(null);
                        if (isDismissOpen) {
                          setDismissingFindingId(null);
                          setDismissError(null);
                        } else {
                          setDismissingFindingId(finding.id);
                          setDismissDraft(review.dismissalJustification || '');
                          setDismissError(null);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        isDismissOpen || review.status === 'dismissed'
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                      }`}
                    >
                      <XCircle className="w-4 h-4 text-amber-600" />
                      <span>Override / Dismiss with Justification</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDismissingFindingId(null);
                        setNotingFindingId(isNoteOpen ? null : finding.id);
                        setNoteDraft('');
                        setNoteOwnerDraft('');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        isNoteOpen
                          ? 'bg-blue-50 text-blue-800 border-blue-300'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                      }`}
                    >
                      <MessageSquarePlus className="w-4 h-4 text-blue-600" />
                      <span>Add Remediation Note</span>
                    </button>
                  </div>

                  {review.status !== 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleReopenFinding(finding)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reopen Review</span>
                    </button>
                  )}
                </div>

                {/* Inline Panel: Override / Dismiss with Justification */}
                {isDismissOpen && (
                  <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-950">
                        Record Mandatory Justification for Override / Dismissal
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDismissingFindingId(null);
                          setDismissError(null);
                        }}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {DISMISSAL_JUSTIFICATION_TEMPLATES.map((template, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setDismissDraft(template);
                            setDismissError(null);
                          }}
                          className="text-[11px] text-left px-2.5 py-1 bg-white hover:bg-amber-100/70 text-slate-700 border border-amber-200 rounded-lg transition-colors cursor-pointer"
                        >
                          Use template {idx + 1}
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      value={dismissDraft}
                      onChange={(e) => {
                        setDismissDraft(e.target.value);
                        if (dismissError) setDismissError(null);
                      }}
                      placeholder="Document compensating hardware control, signed exception ticket, or false-positive verification..."
                      className="w-full p-2.5 text-xs bg-white border border-amber-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    />

                    {dismissError && (
                      <p className="text-xs font-semibold text-red-700">{dismissError}</p>
                    )}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleConfirmDismiss(finding)}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        Confirm Override &amp; Log Justification
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Panel: Add Remediation Note */}
                {isNoteOpen && (
                  <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-xl space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-950">
                        Add Engineering Remediation Note
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotingFindingId(null)}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Enter mitigation steps, BIOS/MDM policy ID, or verification milestone..."
                          className="w-full px-3 py-2 text-xs bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={noteOwnerDraft}
                          onChange={(e) => setNoteOwnerDraft(e.target.value)}
                          placeholder="Owner / Ticket (e.g., SEC-412)"
                          className="w-full px-3 py-2 text-xs bg-white border border-blue-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSaveRemediationNote(finding)}
                        disabled={!noteDraft.trim()}
                        className="px-4 py-2 bg-[#2054b0] hover:bg-[#19438e] disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        Save Remediation Note
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Live Human-in-the-Loop Audit Trail & Export Footer Card */}
      <section className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-blue-600" />
              <span>Audit Trail &amp; SIEM Export Readiness</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every approval, override justification, and remediation note is recorded chronologically for external audits.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateAuditPackage}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#2054b0] hover:bg-[#19438e] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Generate Audit Package</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
          {auditTrail.map((evt) => (
            <div
              key={evt.id}
              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                  {evt.timestamp}
                </span>
                <span className="font-mono text-[11px] font-bold text-slate-800 shrink-0">
                  {evt.action}
                </span>
                <span className="text-slate-700 truncate">{evt.detail}</span>
              </div>
              <span className="text-[11px] text-slate-500 shrink-0">{evt.actor}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Audit Package Modal (Print-Ready HTML + Downloadable SIEM JSON) */}
      <AuditPackageModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        auditPackage={generatedAuditPackage}
      />
    </div>
  );
};

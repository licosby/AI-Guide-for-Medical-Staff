/**
 * Type definitions for the HP Wolf & Edge Hardware Compliance Governance module.
 * Structured so mock data can be seamlessly swapped with live fleet telemetry or SIEM APIs.
 */

export type CompliancePresetId =
  | 'standard-enterprise'
  | 'hp-wolf-edge'
  | 'high-risk-physical';

export type ComplianceSeverity = 'Critical' | 'High' | 'Moderate' | 'Low';

export type FrameworkCategory =
  | 'NIST AI RMF 1.0'
  | 'ISO/IEC 42001'
  | 'Hardware & Firmware Privacy';

export type NistRmfFunction = 'Govern' | 'Map' | 'Measure' | 'Manage';

export type HumanVerificationStatus = 'pending' | 'approved' | 'dismissed';

export interface ConfidenceFactor {
  label: string;
  signalStrength: 'Strong' | 'Moderate' | 'Limited';
  detail: string;
}

export interface RemediationNote {
  id: string;
  author: string;
  timestamp: string;
  text: string;
  ownerTag?: string;
}

export interface ComplianceFinding {
  id: string;
  presetId: CompliancePresetId;
  title: string;
  summary: string;
  severity: ComplianceSeverity;
  framework: FrameworkCategory;
  frameworkClause: string; // e.g., "NIST AI RMF MAP 1.5", "ISO/IEC 42001 A.8.4"
  nistFunction?: NistRmfFunction;
  affectedAsset: string;
  telemetrySignal: string;
  recommendedMitigation: string;
  hardwareContext: string;
  /** Model determination confidence percentage (0–100) */
  confidenceScore: number;
  /** Statistical uncertainty band (+/- percentage points) */
  uncertaintyMargin: number;
  /** Factors explaining why the model is confident or uncertain */
  confidenceFactors: ConfidenceFactor[];
  /** Whether finding was dynamically triggered by user posture toggles / custom check */
  isDynamicCheck?: boolean;
}

export interface HumanReviewState {
  status: HumanVerificationStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  dismissalJustification?: string;
  remediationNotes: RemediationNote[];
}

export interface SystemPostureInputs {
  workloadName: string;
  fleetScope: string;
  reviewerName: string;
  firmwareAttestationEnabled: boolean;
  npuEnclaveIsolation: boolean;
  zeroTrustDlpActive: boolean;
  hardwareKillSwitchVerified: boolean;
  cloudTelemetryEgressRestricted: boolean;
}

export interface CompliancePresetConfig {
  id: CompliancePresetId;
  name: string;
  shortName: string;
  subtitle: string;
  environmentTag: string;
  description: string;
  architectureHighlights: string[];
  defaultPosture: SystemPostureInputs;
  baselineFindings: ComplianceFinding[];
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: 'APPROVED' | 'DISMISSED' | 'REMEDIATION_NOTE' | 'REOPENED' | 'PRESET_CHANGED' | 'CUSTOM_SCAN';
  findingId?: string;
  findingTitle?: string;
  detail: string;
}

export interface AuditPackageExport {
  schemaVersion: string;
  generatedAt: string;
  reportId: string;
  integrityChecksum: string;
  organizationContext: {
    platform: string;
    presetId: CompliancePresetId;
    presetName: string;
    workloadName: string;
    fleetScope: string;
    reviewerName: string;
  };
  postureSnapshot: SystemPostureInputs;
  summaryMetrics: {
    totalFindings: number;
    approvedCount: number;
    dismissedCount: number;
    pendingCount: number;
    criticalAndHighOpen: number;
    averageConfidence: number;
    frameworkCoverage: Record<FrameworkCategory, number>;
  };
  approvedFindings: Array<ComplianceFinding & { review: HumanReviewState }>;
  dismissedFindings: Array<ComplianceFinding & { review: HumanReviewState }>;
  pendingFindings: Array<ComplianceFinding & { review: HumanReviewState }>;
  auditTrail: AuditEvent[];
}

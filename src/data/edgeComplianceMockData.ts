/**
 * Swappable Mock Data & Configuration for HP Wolf & Edge Hardware Compliance Governance.
 *
 * Production Integration Guide:
 * Replace `COMPLIANCE_PRESETS` and `JUSTIFICATION_TEMPLATES` fetches with REST/GraphQL
 * endpoints from your HP Wolf Security Controller, Fleet MDM, or SIEM compliance API.
 */

import {
  CompliancePresetConfig,
  CompliancePresetId,
  FrameworkCategory,
} from '../types/edgeCompliance';

export const FRAMEWORK_DESCRIPTIONS: Record<
  FrameworkCategory,
  { title: string; scope: string; referenceUrlLabel: string }
> = {
  'NIST AI RMF 1.0': {
    title: 'NIST AI Risk Management Framework 1.0',
    scope: 'Govern, Map, Measure, and Manage lifecycle trustworthiness controls',
    referenceUrlLabel: 'NIST AI 100-1',
  },
  'ISO/IEC 42001': {
    title: 'ISO/IEC 42001:2023 AIMS',
    scope: 'Enterprise AI Management System governance, Annex A controls, and auditability',
    referenceUrlLabel: 'ISO/IEC 42001 Annex A',
  },
  'Hardware & Firmware Privacy': {
    title: 'Hardware & Firmware Privacy Controls',
    scope: 'Zero-Trust endpoint isolation, BIOS root-of-trust, NPU enclaves, and DLP',
    referenceUrlLabel: 'Zero-Trust Endpoint Baseline',
  },
};

export const DISMISSAL_JUSTIFICATION_TEMPLATES: string[] = [
  'Compensating hardware control verified via HP Sure Start / TPM 2.0 attestation.',
  'Risk accepted for isolated air-gapped lab subnet under signed CISO exception.',
  'False positive confirmed: telemetry payload is anonymized prior to NPU inference.',
  'Scheduled firmware patch window approved in Change Advisory Board ticket.',
];

export const COMPLIANCE_PRESETS: Record<CompliancePresetId, CompliancePresetConfig> = {
  'hp-wolf-edge': {
    id: 'hp-wolf-edge',
    name: 'HP Wolf Edge & Endpoint AI',
    shortName: 'HP Wolf Edge & Endpoint',
    subtitle: 'On-Device Telemetry, Firmware Isolation, NPU Processing, Zero-Trust Architecture',
    environmentTag: 'Zero-Trust Endpoint Fleet',
    description:
      'Enforces hardware-rooted security, micro-VM isolation, local NPU inference containment, and BIOS/UEFI firmware integrity across distributed enterprise AI PCs and edge workstations.',
    architectureHighlights: [
      'Local NPU Inference & Enclave Memory Protection',
      'Hardware-Enforced Micro-VM Containment',
      'BIOS / UEFI Self-Healing Root-of-Trust',
      'Zero-Trust Endpoint DLP & Telemetry Minimization',
    ],
    defaultPosture: {
      workloadName: 'Enterprise AI PC Fleet — Clinical & Executive Endpoints',
      fleetScope: '2,450 Managed Workstations (HP EliteBook / ZBook NPU Tier)',
      reviewerName: 'Elena Vance, Principal AI Security Architect',
      firmwareAttestationEnabled: true,
      npuEnclaveIsolation: true,
      zeroTrustDlpActive: false,
      hardwareKillSwitchVerified: true,
      cloudTelemetryEgressRestricted: false,
    },
    baselineFindings: [
      {
        id: 'wolf-001',
        presetId: 'hp-wolf-edge',
        title: 'Unencrypted Local NPU KV-Cache Swapping to System Pagefile',
        summary:
          'On-device LLM inference sessions on ZBook NPU endpoints permit temporary attention-cache spillover into non-encrypted OS swap partitions during memory pressure.',
        severity: 'Critical',
        framework: 'Hardware & Firmware Privacy',
        frameworkClause: 'HW-PRIV ZT-4.2 · Memory Enclave Isolation',
        nistFunction: 'Manage',
        affectedAsset: 'Edge NPU Runtime v3.4 (148 endpoints)',
        telemetrySignal: 'DMA/Swap telemetry detected 1.8 GB unencrypted tensor page writes',
        recommendedMitigation:
          'Pin NPU model weights and KV-cache strictly within hardware-encrypted enclave memory (SME/SEV or TPM-sealed RAM buffer) and disable OS swap fallback for AI inference worker processes.',
        hardwareContext: 'NPU Dedicated SRAM / Host Memory Encryption Controller',
        confidenceScore: 93,
        uncertaintyMargin: 4,
        confidenceFactors: [
          {
            label: 'Kernel Memory Telemetry',
            signalStrength: 'Strong',
            detail: 'Verified via OS pagefile I/O hooks across 148 active NPU hosts.',
          },
          {
            label: 'Enclave Policy Signature',
            signalStrength: 'Strong',
            detail: 'Driver manifest confirms swap-fallback flag is currently enabled.',
          },
          {
            label: 'Data Sensitivity Classification',
            signalStrength: 'Moderate',
            detail: 'Prompt payloads vary by department; PII presence inferred from DLP tag.',
          },
        ],
      },
      {
        id: 'wolf-002',
        presetId: 'hp-wolf-edge',
        title: 'Unfiltered Endpoint Telemetry Egress to External Model Analytics',
        summary:
          'Diagnostic telemetry agents transmit raw prompt metadata and peripheral context outside the corporate Zero-Trust boundary without edge redaction.',
        severity: 'High',
        framework: 'NIST AI RMF 1.0',
        frameworkClause: 'NIST AI RMF MAP 1.5 · Data Lineage & Context',
        nistFunction: 'Map',
        affectedAsset: 'Fleet Telemetry Collector Daemon',
        telemetrySignal: 'Outbound TLS session to external analytics endpoint (42 KB/hr per host)',
        recommendedMitigation:
          'Enforce on-device Zero-Trust DLP scrubbing prior to telemetry serialization, restrict egress to private SIEM collectors via mTLS, and enable local differential privacy aggregation.',
        hardwareContext: 'Endpoint NIC / Hardware-Enforced Micro-VM Proxy',
        confidenceScore: 88,
        uncertaintyMargin: 6,
        confidenceFactors: [
          {
            label: 'Egress Packet Header Audit',
            signalStrength: 'Strong',
            detail: 'Confirmed outbound destination outside approved corporate CIDR.',
          },
          {
            label: 'Payload Redaction Inspection',
            signalStrength: 'Moderate',
            detail: 'Sampled 12% of telemetry batches; partial redaction rules active.',
          },
        ],
      },
      {
        id: 'wolf-003',
        presetId: 'hp-wolf-edge',
        title: 'Signed Firmware Rollback Protection Gap on Legacy BIOS Nodes',
        summary:
          'A subset of field endpoints allows signed downgrade to an older UEFI image lacking updated microcode mitigations for side-channel inference extraction.',
        severity: 'High',
        framework: 'Hardware & Firmware Privacy',
        frameworkClause: 'HW-PRIV FW-1.8 · Root-of-Trust Anti-Rollback',
        nistFunction: 'Govern',
        affectedAsset: 'UEFI/BIOS Fleet Cohort B (64 devices)',
        telemetrySignal: 'TPM 2.0 PCR-0 attestation hash diverges from gold baseline v2.14',
        recommendedMitigation:
          'Enable hardware BIOS Sure Start anti-rollback fuses via fleet MDM policy, require TPM 2.0 PCR-0/PCR-7 attestation prior to unlocking local AI model decryption keys.',
        hardwareContext: 'SPI Flash Controller & Discrete TPM 2.0 Security Chip',
        confidenceScore: 96,
        uncertaintyMargin: 2,
        confidenceFactors: [
          {
            label: 'TPM 2.0 PCR Attestation',
            signalStrength: 'Strong',
            detail: 'Cryptographically signed boot quote mismatch on 64 devices.',
          },
          {
            label: 'MDM Inventory Sync',
            signalStrength: 'Strong',
            detail: 'Last heartbeat received within 15 minutes.',
          },
        ],
      },
      {
        id: 'wolf-004',
        presetId: 'hp-wolf-edge',
        title: 'AI Plugin Execution Outside Hardware Micro-VM Sandbox',
        summary:
          'Local document-summarization extensions invoke host shell utilities directly rather than executing inside ephemeral hardware-isolated micro-VMs.',
        severity: 'Moderate',
        framework: 'ISO/IEC 42001',
        frameworkClause: 'ISO/IEC 42001 A.8.4 · AI System Operational Security',
        nistFunction: 'Manage',
        affectedAsset: 'Document Assistant Local Runtime',
        telemetrySignal: 'Child process spawn detected outside hypervisor isolation boundary',
        recommendedMitigation:
          'Route all untrusted document ingestion and AI plugin tool calls through hardware-virtualized micro-VM containers with read-only host mounts and ephemeral memory teardown.',
        hardwareContext: 'CPU Hardware Virtualization (VT-x / AMD-V) Isolation Layer',
        confidenceScore: 79,
        uncertaintyMargin: 9,
        confidenceFactors: [
          {
            label: 'Process Lineage Monitor',
            signalStrength: 'Strong',
            detail: 'Observed 4 unsandboxed PDF parser invocations in last 24h.',
          },
          {
            label: 'Extension Policy Coverage',
            signalStrength: 'Limited',
            detail: 'Third-party plugin manifest lacks formal capability declarations.',
          },
        ],
      },
      {
        id: 'wolf-005',
        presetId: 'hp-wolf-edge',
        title: 'Quantized Edge Model Drift Lacks Automated Baseline Measurement',
        summary:
          'INT4 quantized models deployed to low-power NPUs show periodic accuracy variance on domain-specific terminology without scheduled local benchmark checks.',
        severity: 'Low',
        framework: 'NIST AI RMF 1.0',
        frameworkClause: 'NIST AI RMF MEASURE 2.6 · Post-Deployment Performance',
        nistFunction: 'Measure',
        affectedAsset: 'On-Device Quantized Model Pack v1.9-INT4',
        telemetrySignal: 'Local validation harness last executed 47 days ago (SLA: 30 days)',
        recommendedMitigation:
          'Schedule weekly offline canary evaluation suites on representative edge hardware SKUs and log quantization perplexity deltas to the ISO 42001 compliance ledger.',
        hardwareContext: 'On-Device NPU Quantization Runtime',
        confidenceScore: 68,
        uncertaintyMargin: 13,
        confidenceFactors: [
          {
            label: 'Canary Eval Cadence',
            signalStrength: 'Strong',
            detail: 'Verified stale timestamp in local model registry.',
          },
          {
            label: 'Real-World Error Rate',
            signalStrength: 'Limited',
            detail: 'Zero-Trust privacy mode intentionally hides user prompt ground truth.',
          },
        ],
      },
    ],
  },

  'standard-enterprise': {
    id: 'standard-enterprise',
    name: 'Standard Enterprise AI (SaaS / Cloud)',
    shortName: 'Standard Enterprise AI',
    subtitle: 'Multi-Tenant Cloud APIs, Prompt Governance, Data Residency, Vendor SLA Assurance',
    environmentTag: 'Cloud / SaaS Governance',
    description:
      'Evaluates cloud-hosted AI models, enterprise API gateways, tenant isolation boundaries, and regulatory alignment for organization-wide SaaS productivity and decision-support tools.',
    architectureHighlights: [
      'API Gateway Prompt & PII Redaction',
      'Multi-Tenant Data Residency Controls',
      'Vendor Model Card & SLA Governance',
      'Role-Based Audit Logging & SIEM Streaming',
    ],
    defaultPosture: {
      workloadName: 'Enterprise Knowledge Copilot & Cloud Inference Gateway',
      fleetScope: 'Global Cloud Workspace (US-East / EU-Central Regions)',
      reviewerName: 'Elena Vance, Principal AI Security Architect',
      firmwareAttestationEnabled: true,
      npuEnclaveIsolation: false,
      zeroTrustDlpActive: true,
      hardwareKillSwitchVerified: false,
      cloudTelemetryEgressRestricted: true,
    },
    baselineFindings: [
      {
        id: 'saas-001',
        presetId: 'standard-enterprise',
        title: 'Missing Zero-Data-Retention Contractual Attestation on Sub-Processor',
        summary:
          'Secondary cloud inference fallback region routes prompts through a sub-processor whose enterprise zero-retention addendum is pending renewal.',
        severity: 'Critical',
        framework: 'ISO/IEC 42001',
        frameworkClause: 'ISO/IEC 42001 A.10.3 · Third-Party & Supplier Governance',
        nistFunction: 'Govern',
        affectedAsset: 'Cloud Inference Failover Pool (Region B)',
        telemetrySignal: 'Vendor compliance registry flag: ZDR Addendum expires in 4 days',
        recommendedMitigation:
          'Pin inference routing exclusively to ZDR-verified primary endpoints, disable automatic cross-region failover until legal attestation is signed, and enable gateway payload tokenization.',
        hardwareContext: 'Cloud HSM / Enterprise API Gateway Boundary',
        confidenceScore: 91,
        uncertaintyMargin: 5,
        confidenceFactors: [
          {
            label: 'Contract Registry Metadata',
            signalStrength: 'Strong',
            detail: 'Expiration date pulled directly from procurement ledger.',
          },
          {
            label: 'Failover Traffic Volume',
            signalStrength: 'Moderate',
            detail: '0.4% of requests hit fallback pool during peak load.',
          },
        ],
      },
      {
        id: 'saas-002',
        presetId: 'standard-enterprise',
        title: 'Prompt Injection Filtering Coverage Gap on Indirect RAG Connectors',
        summary:
          'External SharePoint and email ingestion connectors pass untrusted rich-text fields into system context without delimiter isolation or classifier scanning.',
        severity: 'High',
        framework: 'NIST AI RMF 1.0',
        frameworkClause: 'NIST AI RMF MEASURE 2.7 · Security & Resilience Testing',
        nistFunction: 'Measure',
        affectedAsset: 'Enterprise RAG Ingestion Pipeline',
        telemetrySignal: 'Red-team probe achieved 14% indirect instruction override rate',
        recommendedMitigation:
          'Deploy deterministic prompt-boundary tagging, enforce least-privilege tool scoping per user session, and run automated indirect injection regression gates prior to connector promotion.',
        hardwareContext: 'API Gateway WAF & Policy Enforcement Point',
        confidenceScore: 84,
        uncertaintyMargin: 7,
        confidenceFactors: [
          {
            label: 'Red-Team Benchmark Suite',
            signalStrength: 'Strong',
            detail: '250 adversarial prompts evaluated against staging pipeline.',
          },
          {
            label: 'Production Document Diversity',
            signalStrength: 'Moderate',
            detail: 'External vendor attachments introduce unseen formatting patterns.',
          },
        ],
      },
      {
        id: 'saas-003',
        presetId: 'standard-enterprise',
        title: 'Incomplete AI System Impact Assessment for HR & Finance Workflows',
        summary:
          'Two newly onboarded departmental copilots lack formally signed ISO/IEC 42001 Annex A.5 impact assessments documenting stakeholder harm boundaries.',
        severity: 'Moderate',
        framework: 'ISO/IEC 42001',
        frameworkClause: 'ISO/IEC 42001 A.5.2 · AI System Impact Assessment',
        nistFunction: 'Govern',
        affectedAsset: 'Finance Forecasting & Recruiting Assistants',
        telemetrySignal: 'Governance portal shows 2 of 9 production apps missing A.5 sign-off',
        recommendedMitigation:
          'Require completed AI Impact Assessment checklists and executive risk-owner approval before promoting departmental copilots from pilot to enterprise-wide availability.',
        hardwareContext: 'Cloud SaaS Control Plane',
        confidenceScore: 95,
        uncertaintyMargin: 3,
        confidenceFactors: [
          {
            label: 'Governance Portal Ledger',
            signalStrength: 'Strong',
            detail: 'Deterministic check against signed artifact repository.',
          },
        ],
      },
      {
        id: 'saas-004',
        presetId: 'standard-enterprise',
        title: 'Browser Extension Cache Retains Sensitive Enterprise Prompts Locally',
        summary:
          'Client browser companion stores recent prompt drafts in unencrypted localStorage, exposing enterprise IP if a corporate laptop is lost or shared.',
        severity: 'Moderate',
        framework: 'Hardware & Firmware Privacy',
        frameworkClause: 'HW-PRIV DLP-2.1 · Client Endpoint Artifact Protection',
        nistFunction: 'Manage',
        affectedAsset: 'Chrome/Edge Enterprise AI Companion v2.3',
        telemetrySignal: 'Endpoint DLP scan detected cached prompt strings in user profile DB',
        recommendedMitigation:
          'Disable persistent browser localStorage caching via MDM policy, bind session tokens to hardware-backed TPM credentials, and enforce BitLocker full-disk encryption.',
        hardwareContext: 'Endpoint Storage Encryption & TPM Token Binding',
        confidenceScore: 76,
        uncertaintyMargin: 10,
        confidenceFactors: [
          {
            label: 'Endpoint DLP Sampling',
            signalStrength: 'Moderate',
            detail: 'Scanned 320 laptops; 19% retained non-empty draft cache.',
          },
          {
            label: 'Profile Encryption State',
            signalStrength: 'Limited',
            detail: 'BYOD contractor devices report partial telemetry only.',
          },
        ],
      },
    ],
  },

  'high-risk-physical': {
    id: 'high-risk-physical',
    name: 'High-Risk Physical Systems',
    shortName: 'High-Risk Physical Systems',
    subtitle: '3D Printing / Additive Manufacturing / Thermal Telemetry & Safety Interlocks',
    environmentTag: 'Cyber-Physical Safety',
    description:
      'Governs cyber-physical AI systems controlling industrial 3D printers, Multi Jet Fusion additive manufacturing cells, laser sintering optics, and real-time thermal telemetry loops.',
    architectureHighlights: [
      'Real-Time Thermal Camera Anomaly Detection',
      'Hardware-Enforced Thermal Kill-Switch Interlocks',
      'Signed G-Code / Voxel Build-File Integrity',
      'OT/IT Air-Gap & Deterministic PLC Guardrails',
    ],
    defaultPosture: {
      workloadName: 'HP Multi Jet Fusion Additive Cell — Thermal Vision AI',
      fleetScope: '18 Industrial 3D Print Cells (Plant Floor Zone 4)',
      reviewerName: 'Elena Vance, Principal AI Security Architect',
      firmwareAttestationEnabled: true,
      npuEnclaveIsolation: true,
      zeroTrustDlpActive: true,
      hardwareKillSwitchVerified: false,
      cloudTelemetryEgressRestricted: true,
    },
    baselineFindings: [
      {
        id: 'phys-001',
        presetId: 'high-risk-physical',
        title: 'AI Thermal Compensation Loop Can Exceed Hardware Lamp Ceiling Without PLC Interlock',
        summary:
          'Closed-loop vision model dynamically adjusts infrared fusing lamp wattage based on powder-bed thermal frames, but secondary PLC hard-limit verification is bypassed in adaptive mode.',
        severity: 'Critical',
        framework: 'NIST AI RMF 1.0',
        frameworkClause: 'NIST AI RMF MANAGE 1.3 · Physical Safety Overrides',
        nistFunction: 'Manage',
        affectedAsset: 'MJF Cell #04–#11 Thermal Fusion Controller',
        telemetrySignal: 'Transient bed peak reached 196.4°C (Soft AI limit: 192°C; Hard interlock: unverified)',
        recommendedMitigation:
          'Enforce an independent, non-AI hardware safety PLC thermal cutoff relay that physically clamps lamp power regardless of AI model commands, and require signed dual-channel watchdog heartbeats.',
        hardwareContext: 'Industrial Safety PLC / IR Fusing Lamp Power Relay',
        confidenceScore: 94,
        uncertaintyMargin: 3,
        confidenceFactors: [
          {
            label: 'IR Thermal Array Telemetry',
            signalStrength: 'Strong',
            detail: 'High-frequency 60Hz thermopile logs confirmed overshoot spikes.',
          },
          {
            label: 'PLC Ladder Logic Audit',
            signalStrength: 'Strong',
            detail: 'Adaptive mode bypass flag confirmed in controller config.',
          },
        ],
      },
      {
        id: 'phys-002',
        presetId: 'high-risk-physical',
        title: 'Unsigned Voxel / 3MF Build Job Files Accepted by Edge Slicing Accelerator',
        summary:
          'Local edge compute node accepts 3D CAD / voxel job packages over the factory VLAN without cryptographic signature verification, risking malicious internal void injection in safety-critical parts.',
        severity: 'Critical',
        framework: 'Hardware & Firmware Privacy',
        frameworkClause: 'HW-PRIV OT-5.1 · Signed Manufacturing Artifact Integrity',
        nistFunction: 'Govern',
        affectedAsset: 'Additive Edge Slicer & Job Queue Controller',
        telemetrySignal: '14 of 52 queued production builds lacked HSM digital signature',
        recommendedMitigation:
          'Mandate hardware-backed PKI signing on all 3MF/voxel build files at CAD export, verify signatures inside the printer TPM secure boot enclave before initiating powder deposition.',
        hardwareContext: 'Embedded TPM 2.0 & Industrial Edge Gateway',
        confidenceScore: 97,
        uncertaintyMargin: 2,
        confidenceFactors: [
          {
            label: 'Job Queue Signature Check',
            signalStrength: 'Strong',
            detail: 'Deterministic cryptographic verification across all 52 builds.',
          },
        ],
      },
      {
        id: 'phys-003',
        presetId: 'high-risk-physical',
        title: 'Thermal Sensor Occlusion / Dust Drift Degrades Defect Classifier Confidence',
        summary:
          'Airborne polymer powder accumulation on thermal camera optics shifts pixel emissivity readings, lowering AI delamination detection recall below ISO production tolerances.',
        severity: 'High',
        framework: 'NIST AI RMF 1.0',
        frameworkClause: 'NIST AI RMF MEASURE 2.5 · Sensor Robustness & Drift',
        nistFunction: 'Measure',
        affectedAsset: 'Overhead LWIR Vision Sensor — Cells #02, #07, #14',
        telemetrySignal: 'Blackbody reference drift +2.8°C; classifier entropy up 31%',
        recommendedMitigation:
          'Trigger automatic pause-and-clean maintenance alerts when optical reference variance exceeds ±1.0°C, and route uncertain layer frames (<80% confidence) to human quality engineers.',
        hardwareContext: 'LWIR Thermal Camera Module & Edge Vision NPU',
        confidenceScore: 74,
        uncertaintyMargin: 12,
        confidenceFactors: [
          {
            label: 'Blackbody Reference Drift',
            signalStrength: 'Strong',
            detail: 'Measured +2.8°C drift over 120 print hours.',
          },
          {
            label: 'Cross-Material Calibration',
            signalStrength: 'Limited',
            detail: 'PA12 and TPU powders exhibit different emissivity curves under dust.',
          },
        ],
      },
      {
        id: 'phys-004',
        presetId: 'high-risk-physical',
        title: 'Missing Operator Override Traceability in ISO/IEC 42001 Production Ledger',
        summary:
          'Plant floor operators can manually clear AI-flagged thermal anomalies on the HMI touchscreen without logging a reason code tied to the serialized part batch.',
        severity: 'Moderate',
        framework: 'ISO/IEC 42001',
        frameworkClause: 'ISO/IEC 42001 A.9.3 · Human Oversight & Traceability',
        nistFunction: 'Govern',
        affectedAsset: 'Print Cell HMI Control Panel',
        telemetrySignal: '9 manual anomaly overrides recorded this week with blank reason codes',
        recommendedMitigation:
          'Require badge-authenticated human-in-the-loop justification codes on the HMI before resuming paused print jobs and stream signed override records to the enterprise SIEM and QMS.',
        hardwareContext: 'Industrial HMI Terminal & Smart-Card Reader',
        confidenceScore: 89,
        uncertaintyMargin: 5,
        confidenceFactors: [
          {
            label: 'HMI Event Log Audit',
            signalStrength: 'Strong',
            detail: '9 override events extracted from local SQLite audit buffer.',
          },
        ],
      },
    ],
  },
};

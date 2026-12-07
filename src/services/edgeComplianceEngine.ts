/**
 * Deterministic Compliance Evaluation Engine & Audit Package Exporter.
 * Maps user posture toggles, custom system checks, and preset rules against
 * NIST AI RMF 1.0, ISO/IEC 42001, and Hardware & Firmware Privacy controls.
 */

import {
  AuditEvent,
  AuditPackageExport,
  ComplianceFinding,
  CompliancePresetConfig,
  ComplianceSeverity,
  FrameworkCategory,
  HumanReviewState,
  SystemPostureInputs,
} from '../types/edgeCompliance';

/**
 * Evaluates baseline preset findings plus dynamic findings triggered by current
 * hardware/endpoint posture switches and any custom user-submitted system checks.
 */
export function evaluateEdgeCompliance(
  preset: CompliancePresetConfig,
  posture: SystemPostureInputs,
  customFindings: ComplianceFinding[] = []
): ComplianceFinding[] {
  const dynamicFindings: ComplianceFinding[] = [];

  if (!posture.firmwareAttestationEnabled) {
    dynamicFindings.push({
      id: `dyn-fw-${preset.id}`,
      presetId: preset.id,
      title: 'Hardware Firmware Root-of-Trust Attestation Disabled',
      summary:
        'Endpoints are operating without continuous BIOS/UEFI cryptographic attestation, leaving low-level firmware hooks undetectable prior to AI model loading.',
      severity: 'Critical',
      framework: 'Hardware & Firmware Privacy',
      frameworkClause: 'HW-PRIV FW-1.1 · Hardware Root-of-Trust Verification',
      nistFunction: 'Govern',
      affectedAsset: posture.fleetScope,
      telemetrySignal: 'Posture check: firmwareAttestationEnabled = false',
      recommendedMitigation:
        'Enable continuous TPM 2.0 measured boot and self-healing BIOS verification (HP Sure Start) across all managed endpoints before granting local AI runtime credentials.',
      hardwareContext: 'SPI Flash / Discrete TPM 2.0 Security Processor',
      confidenceScore: 98,
      uncertaintyMargin: 2,
      confidenceFactors: [
        {
          label: 'Direct Policy Configuration',
          signalStrength: 'Strong',
          detail: 'Hardware attestation toggle is explicitly disabled in active posture.',
        },
      ],
      isDynamicCheck: true,
    });
  }

  if (!posture.npuEnclaveIsolation && preset.id !== 'standard-enterprise') {
    dynamicFindings.push({
      id: `dyn-npu-${preset.id}`,
      presetId: preset.id,
      title: 'NPU Inference Running Without Hardware Memory Enclave Isolation',
      summary:
        'Local neural processing workloads execute in shared user-space host memory without hardware isolation, increasing exposure to cross-process memory scraping.',
      severity: 'High',
      framework: 'Hardware & Firmware Privacy',
      frameworkClause: 'HW-PRIV ZT-3.4 · Isolated NPU Compute Boundary',
      nistFunction: 'Manage',
      affectedAsset: posture.workloadName,
      telemetrySignal: 'Posture check: npuEnclaveIsolation = false',
      recommendedMitigation:
        'Enable hardware-virtualized enclave execution for NPU inference pipelines and enforce per-tenant key zeroization immediately upon session termination.',
      hardwareContext: 'On-Device NPU & Memory Encryption Engine',
      confidenceScore: 95,
      uncertaintyMargin: 3,
      confidenceFactors: [
        {
          label: 'Runtime Isolation Flag',
          signalStrength: 'Strong',
          detail: 'Enclave boundary control is currently turned off in workload settings.',
        },
      ],
      isDynamicCheck: true,
    });
  }

  if (!posture.zeroTrustDlpActive) {
    dynamicFindings.push({
      id: `dyn-dlp-${preset.id}`,
      presetId: preset.id,
      title: 'Zero-Trust Endpoint Data Leak Prevention (DLP) Inactive',
      summary:
        'AI prompts, local file embeddings, and telemetry payloads are not screened by hardware-enforced DLP rules for regulated PII, PHI, or proprietary CAD IP.',
      severity: 'High',
      framework: 'ISO/IEC 42001',
      frameworkClause: 'ISO/IEC 42001 A.7.4 · Data Quality & Privacy Controls',
      nistFunction: 'Map',
      affectedAsset: posture.workloadName,
      telemetrySignal: 'Posture check: zeroTrustDlpActive = false',
      recommendedMitigation:
        'Activate inline Zero-Trust DLP inspection at the endpoint AI runtime boundary with automated redaction for PII, credentials, and classified engineering drawings.',
      hardwareContext: 'Endpoint Zero-Trust Security Agent',
      confidenceScore: 92,
      uncertaintyMargin: 4,
      confidenceFactors: [
        {
          label: 'DLP Policy State',
          signalStrength: 'Strong',
          detail: 'Endpoint DLP filter is inactive in current posture profile.',
        },
      ],
      isDynamicCheck: true,
    });
  }

  if (!posture.hardwareKillSwitchVerified && preset.id === 'high-risk-physical') {
    dynamicFindings.push({
      id: `dyn-kill-${preset.id}`,
      presetId: preset.id,
      title: 'Physical Safety Interlock & Emergency Cutoff Unverified',
      summary:
        'High-risk physical manufacturing cells lack a verified out-of-band hardware safety cutoff independent of the AI vision/thermal control loop.',
      severity: 'Critical',
      framework: 'NIST AI RMF 1.0',
      frameworkClause: 'NIST AI RMF MANAGE 2.4 · Failsafe Deactivation Mechanisms',
      nistFunction: 'Manage',
      affectedAsset: posture.fleetScope,
      telemetrySignal: 'Posture check: hardwareKillSwitchVerified = false',
      recommendedMitigation:
        'Complete physical relay continuity test on all print-cell emergency thermal cutoffs and lock out autonomous AI parameter tuning until signed safety PLC verification is recorded.',
      hardwareContext: 'Hardwired Emergency Stop & Thermal Cutoff PLC',
      confidenceScore: 99,
      uncertaintyMargin: 1,
      confidenceFactors: [
        {
          label: 'Safety Interlock Sign-off',
          signalStrength: 'Strong',
          detail: 'Mandatory physical failsafe verification flag is unconfirmed.',
        },
      ],
      isDynamicCheck: true,
    });
  }

  if (!posture.cloudTelemetryEgressRestricted) {
    dynamicFindings.push({
      id: `dyn-egress-${preset.id}`,
      presetId: preset.id,
      title: 'Unrestricted Cloud Telemetry Egress Detected on Edge Fleet',
      summary:
        'Endpoint AI diagnostic logs are permitted to leave the local network segment without strict allow-list pinning or payload minimization.',
      severity: 'Moderate',
      framework: 'NIST AI RMF 1.0',
      frameworkClause: 'NIST AI RMF GOVERN 1.4 · Transparency & Data Governance',
      nistFunction: 'Govern',
      affectedAsset: posture.fleetScope,
      telemetrySignal: 'Posture check: cloudTelemetryEgressRestricted = false',
      recommendedMitigation:
        'Configure Zero-Trust network egress allow-lists restricting telemetry strictly to internal SIEM ingestion endpoints with mTLS client certificates.',
      hardwareContext: 'Endpoint Firewall & mTLS Telemetry Collector',
      confidenceScore: 86,
      uncertaintyMargin: 6,
      confidenceFactors: [
        {
          label: 'Egress Policy Check',
          signalStrength: 'Strong',
          detail: 'Telemetry egress restriction is currently disabled.',
        },
        {
          label: 'Network Proxy Fallback',
          signalStrength: 'Moderate',
          detail: 'Corporate perimeter proxy may still block unapproved domains.',
        },
      ],
      isDynamicCheck: true,
    });
  }

  const severityOrder: Record<ComplianceSeverity, number> = {
    Critical: 0,
    High: 1,
    Moderate: 2,
    Low: 3,
  };

  return [...dynamicFindings, ...customFindings, ...preset.baselineFindings].sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  );
}

/**
 * Evaluates a free-text user system check input and maps it deterministically
 * to NIST AI RMF 1.0, ISO/IEC 42001, or Hardware & Firmware Privacy controls.
 */
export function analyzeCustomSystemInput(
  inputText: string,
  preset: CompliancePresetConfig,
  posture: SystemPostureInputs
): ComplianceFinding {
  const normalized = inputText.toLowerCase();

  let framework: FrameworkCategory = 'NIST AI RMF 1.0';
  let frameworkClause = 'NIST AI RMF MAP 2.3 · Scientific & Technical Limitations';
  let nistFunction: ComplianceFinding['nistFunction'] = 'Map';
  let severity: ComplianceSeverity = 'Moderate';
  let hardwareContext = 'Enterprise Edge Runtime & Policy Engine';
  let mitigation =
    'Document the system condition in the ISO 42001 risk register, enforce human-in-the-loop verification thresholds, and validate controls in staging before fleet rollout.';
  let confidenceScore = 72;
  let uncertaintyMargin = 11;

  if (
    normalized.includes('bios') ||
    normalized.includes('firmware') ||
    normalized.includes('uefi') ||
    normalized.includes('tpm') ||
    normalized.includes('boot') ||
    normalized.includes('usb') ||
    normalized.includes('enclave') ||
    normalized.includes('npu')
  ) {
    framework = 'Hardware & Firmware Privacy';
    frameworkClause = 'HW-PRIV FW-2.4 · Endpoint Firmware & Enclave Integrity';
    nistFunction = 'Manage';
    severity = 'Critical';
    hardwareContext = 'UEFI/BIOS Root-of-Trust & NPU Memory Enclave';
    mitigation =
      'Verify cryptographically signed firmware images via TPM 2.0 measured boot, lock unauthorized peripheral interfaces (USB/DMA), and isolate AI inference memory buffers.';
    confidenceScore = 88;
    uncertaintyMargin: 6;
  } else if (
    normalized.includes('thermal') ||
    normalized.includes('3d') ||
    normalized.includes('print') ||
    normalized.includes('laser') ||
    normalized.includes('temp') ||
    normalized.includes('sensor') ||
    normalized.includes('overheat')
  ) {
    framework = 'NIST AI RMF 1.0';
    frameworkClause = 'NIST AI RMF MANAGE 1.3 · Cyber-Physical Safety Guardrails';
    nistFunction = 'Manage';
    severity = 'Critical';
    hardwareContext = 'Thermal Sensor Array & Hardware PLC Interlock';
    mitigation =
      'Enforce hardwired PLC thermal ceiling cutoffs independent of AI software loops, recalibrate IR/LWIR sensor baselines, and require operator sign-off before resuming print cells.';
    confidenceScore = 85;
    uncertaintyMargin: 7;
  } else if (
    normalized.includes('privacy') ||
    normalized.includes('pii') ||
    normalized.includes('leak') ||
    normalized.includes('dlp') ||
    normalized.includes('telemetry') ||
    normalized.includes('exfiltrat')
  ) {
    framework = 'Hardware & Firmware Privacy';
    frameworkClause = 'HW-PRIV DLP-3.1 · Zero-Trust Telemetry & Data Minimization';
    nistFunction = 'Map';
    severity = 'High';
    hardwareContext = 'Zero-Trust Endpoint DLP & Micro-VM Egress Filter';
    mitigation =
      'Enable on-device PII/IP redaction prior to inference or telemetry export, restrict network destinations via mTLS allow-lists, and purge ephemeral prompt caches on session close.';
    confidenceScore = 84;
    uncertaintyMargin: 7;
  } else if (
    normalized.includes('vendor') ||
    normalized.includes('audit') ||
    normalized.includes('policy') ||
    normalized.includes('iso') ||
    normalized.includes('training') ||
    normalized.includes('bias') ||
    normalized.includes('drift')
  ) {
    framework = 'ISO/IEC 42001';
    frameworkClause = 'ISO/IEC 42001 A.6.2 · AI Lifecycle Governance & Monitoring';
    nistFunction = 'Measure';
    severity = 'High';
    hardwareContext = 'Enterprise AIMS Compliance & Model Registry';
    mitigation =
      'Update the ISO/IEC 42001 Statement of Applicability, schedule periodic drift & fairness evaluations on representative fleet hardware, and assign a named risk owner.';
    confidenceScore = 79;
    uncertaintyMargin: 9;
  }

  return {
    id: `custom-${Date.now()}`,
    presetId: preset.id,
    title: `Custom System Check: ${inputText.trim().slice(0, 72)}${inputText.trim().length > 72 ? '…' : ''}`,
    summary: inputText.trim(),
    severity,
    framework,
    frameworkClause,
    nistFunction,
    affectedAsset: posture.workloadName,
    telemetrySignal: 'User-submitted governance & architecture check',
    recommendedMitigation: mitigation,
    hardwareContext,
    confidenceScore,
    uncertaintyMargin,
    confidenceFactors: [
      {
        label: 'Rule-Based Keyword & Clause Mapping',
        signalStrength: 'Moderate',
        detail: `Matched custom input against ${framework} taxonomy rules.`,
      },
      {
        label: 'Live Hardware Telemetry Corroboration',
        signalStrength: 'Limited',
        detail: 'Manual check entered by reviewer; requires human verification sign-off.',
      },
    ],
    isDynamicCheck: true,
  };
}

/**
 * Generates a deterministic checksum string for SIEM audit package traceability.
 */
function computeSimpleChecksum(payload: string): string {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `FNV1A-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

/**
 * Builds the structured SIEM-ready Audit Package object.
 */
export function buildAuditPackage(
  preset: CompliancePresetConfig,
  posture: SystemPostureInputs,
  findings: ComplianceFinding[],
  reviews: Record<string, HumanReviewState>,
  auditTrail: AuditEvent[]
): AuditPackageExport {
  const defaultReview = (): HumanReviewState => ({
    status: 'pending',
    remediationNotes: [],
  });

  const enriched = findings.map((f) => ({
    ...f,
    review: reviews[f.id] || defaultReview(),
  }));

  const approvedFindings = enriched.filter((f) => f.review.status === 'approved');
  const dismissedFindings = enriched.filter((f) => f.review.status === 'dismissed');
  const pendingFindings = enriched.filter((f) => f.review.status === 'pending');

  const frameworkCoverage: Record<FrameworkCategory, number> = {
    'NIST AI RMF 1.0': findings.filter((f) => f.framework === 'NIST AI RMF 1.0').length,
    'ISO/IEC 42001': findings.filter((f) => f.framework === 'ISO/IEC 42001').length,
    'Hardware & Firmware Privacy': findings.filter(
      (f) => f.framework === 'Hardware & Firmware Privacy'
    ).length,
  };

  const averageConfidence =
    findings.length > 0
      ? Math.round(
          findings.reduce((sum, f) => sum + f.confidenceScore, 0) / findings.length
        )
      : 0;

  const criticalAndHighOpen = enriched.filter(
    (f) =>
      f.review.status !== 'dismissed' &&
      (f.severity === 'Critical' || f.severity === 'High')
  ).length;

  const generatedAt = new Date().toISOString();
  const reportId = `HCAI-AUD-${generatedAt.slice(0, 10).replace(/-/g, '')}-${Math.floor(
    1000 + Math.random() * 9000
  )}`;

  const basePayload = {
    schemaVersion: '1.0.0-siem-hcai',
    generatedAt,
    reportId,
    organizationContext: {
      platform: 'HCAI Compliance Assistant — Enterprise & Edge Governance',
      presetId: preset.id,
      presetName: preset.name,
      workloadName: posture.workloadName,
      fleetScope: posture.fleetScope,
      reviewerName: posture.reviewerName,
    },
    postureSnapshot: posture,
    summaryMetrics: {
      totalFindings: findings.length,
      approvedCount: approvedFindings.length,
      dismissedCount: dismissedFindings.length,
      pendingCount: pendingFindings.length,
      criticalAndHighOpen,
      averageConfidence,
      frameworkCoverage,
    },
    approvedFindings,
    dismissedFindings,
    pendingFindings,
    auditTrail,
  };

  const integrityChecksum = computeSimpleChecksum(JSON.stringify(basePayload));

  return {
    ...basePayload,
    integrityChecksum,
  };
}

/**
 * Escapes untrusted strings safely before embedding in a standalone downloadable HTML report.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a clean, standalone print-ready HTML document for offline archival or PDF printing.
 */
export function buildPrintableHtmlReport(pkg: AuditPackageExport): string {
  const renderSection = (
    heading: string,
    items: AuditPackageExport['approvedFindings'],
    emptyMessage: string
  ) => {
    if (items.length === 0) {
      return `
        <section class="section">
          <h2>${escapeHtml(heading)} (0)</h2>
          <p class="muted">${escapeHtml(emptyMessage)}</p>
        </section>
      `;
    }

    const rows = items
      .map((item) => {
        const notesHtml =
          item.review.remediationNotes.length > 0
            ? `<div class="notes"><strong>Remediation Notes:</strong><ul>${item.review.remediationNotes
                .map(
                  (n) =>
                    `<li>${escapeHtml(n.text)} <span class="muted">(${escapeHtml(
                      n.author
                    )} · ${escapeHtml(n.timestamp)})</span></li>`
                )
                .join('')}</ul></div>`
            : '';

        const justificationHtml = item.review.dismissalJustification
          ? `<div class="justification"><strong>Override / Dismissal Justification:</strong> ${escapeHtml(
              item.review.dismissalJustification
            )}</div>`
          : '';

        return `
          <article class="finding">
            <div class="finding-header">
              <div>
                <span class="sev sev-${item.severity.toLowerCase()}">${escapeHtml(
                  item.severity
                )}</span>
                <span class="clause">${escapeHtml(item.framework)} · ${escapeHtml(
                  item.frameworkClause
                )}</span>
              </div>
              <div class="confidence">Confidence: ${item.confidenceScore}% (±${
                item.uncertaintyMargin
              }%)</div>
            </div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.summary)}</p>
            <div class="meta"><strong>Asset:</strong> ${escapeHtml(
              item.affectedAsset
            )} · <strong>Hardware Context:</strong> ${escapeHtml(
              item.hardwareContext
            )}</div>
            <div class="mitigation"><strong>Recommended Mitigation:</strong> ${escapeHtml(
              item.recommendedMitigation
            )}</div>
            ${justificationHtml}
            ${notesHtml}
          </article>
        `;
      })
      .join('');

    return `
      <section class="section">
        <h2>${escapeHtml(heading)} (${items.length})</h2>
        ${rows}
      </section>
    `;
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>HCAI Governance Audit Package — ${escapeHtml(pkg.reportId)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; font-size: 13px; }
    header { border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { margin: 0 0 4px 0; font-size: 20px; }
    h2 { font-size: 15px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; margin: 24px 0 12px 0; }
    h3 { font-size: 14px; margin: 6px 0; }
    .muted { color: #64748b; font-size: 12px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; background: #f8fafc; }
    .kpi-val { font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .finding { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin-bottom: 12px; page-break-inside: avoid; }
    .finding-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 12px; }
    .sev { font-weight: 700; padding: 2px 8px; border-radius: 4px; margin-right: 8px; text-transform: uppercase; font-size: 11px; }
    .sev-critical { background: #fee2e2; color: #991b1b; }
    .sev-high { background: #ffedd5; color: #9a3412; }
    .sev-moderate { background: #fef3c7; color: #92400e; }
    .sev-low { background: #dbeafe; color: #1e40af; }
    .clause { font-family: monospace; color: #334155; font-weight: 600; }
    .confidence { font-family: monospace; color: #475569; }
    .meta { font-size: 12px; color: #475569; margin: 6px 0; }
    .mitigation { background: #f1f5f9; padding: 8px 10px; border-radius: 6px; margin-top: 8px; }
    .justification { background: #fefce8; border: 1px solid #fde047; padding: 8px 10px; border-radius: 6px; margin-top: 8px; }
    .notes { background: #eff6ff; padding: 8px 10px; border-radius: 6px; margin-top: 8px; }
    .notes ul { margin: 4px 0 0 18px; padding: 0; }
    footer { margin-top: 32px; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>HCAI Enterprise &amp; Edge Hardware Compliance Audit Package</h1>
      <div class="muted">${escapeHtml(pkg.organizationContext.presetName)} · ${escapeHtml(
        pkg.organizationContext.workloadName
      )}</div>
      <div class="muted">Fleet Scope: ${escapeHtml(
        pkg.organizationContext.fleetScope
      )} · Reviewer: ${escapeHtml(pkg.organizationContext.reviewerName)}</div>
    </div>
    <div style="text-align:right">
      <div><strong>Report ID:</strong> <code>${escapeHtml(pkg.reportId)}</code></div>
      <div class="muted">Generated: ${escapeHtml(pkg.generatedAt)}</div>
      <div class="muted">Integrity: <code>${escapeHtml(pkg.integrityChecksum)}</code></div>
    </div>
  </header>

  <div class="kpi-grid">
    <div class="kpi"><div class="muted">Total Findings</div><div class="kpi-val">${
      pkg.summaryMetrics.totalFindings
    }</div></div>
    <div class="kpi"><div class="muted">Approved Findings</div><div class="kpi-val">${
      pkg.summaryMetrics.approvedCount
    }</div></div>
    <div class="kpi"><div class="muted">Dismissed / Overridden</div><div class="kpi-val">${
      pkg.summaryMetrics.dismissedCount
    }</div></div>
    <div class="kpi"><div class="muted">Mean Model Confidence</div><div class="kpi-val">${
      pkg.summaryMetrics.averageConfidence
    }%</div></div>
  </div>

  ${renderSection(
    'Approved Findings & Active Mitigations',
    pkg.approvedFindings,
    'No findings have been formally approved yet.'
  )}
  ${renderSection(
    'Overridden / Dismissed Alerts (With Justification)',
    pkg.dismissedFindings,
    'No alerts have been overridden or dismissed.'
  )}
  ${renderSection(
    'Pending Human-in-the-Loop Review',
    pkg.pendingFindings,
    'All findings have been reviewed by a human verifier.'
  )}

  <footer>
    <span>Aligned with NIST AI RMF 1.0, ISO/IEC 42001, and Hardware &amp; Firmware Privacy Baselines</span>
    <span>Checksum: ${escapeHtml(pkg.integrityChecksum)}</span>
  </footer>
</body>
</html>`;
}

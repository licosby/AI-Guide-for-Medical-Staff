import React, { useState } from 'react';
import {
  X,
  Printer,
  Download,
  FileJson,
  FileText,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { AuditPackageExport } from '../types/edgeCompliance';
import { buildPrintableHtmlReport } from '../services/edgeComplianceEngine';

interface AuditPackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditPackage: AuditPackageExport | null;
}

/**
 * Displays a print-ready HTML compliance summary and downloadable SIEM-ready JSON package.
 * Uses in-app print styling and safe Blob downloads (no window.open / window.alert).
 */
export const AuditPackageModal: React.FC<AuditPackageModalProps> = ({
  isOpen,
  onClose,
  auditPackage,
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'json'>('summary');
  const [copied, setCopied] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  if (!isOpen || !auditPackage) return null;

  const formattedJson = JSON.stringify(auditPackage, null, 2);

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadStatus(`Downloaded ${filename}`);
    setTimeout(() => setDownloadStatus(null), 3000);
  };

  const handleDownloadJson = () => {
    triggerDownload(
      formattedJson,
      `${auditPackage.reportId.toLowerCase()}-siem.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleDownloadHtml = () => {
    const html = buildPrintableHtmlReport(auditPackage);
    triggerDownload(
      html,
      `${auditPackage.reportId.toLowerCase()}-report.html`,
      'text/html;charset=utf-8'
    );
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setDownloadStatus('Clipboard unavailable — use Download JSON instead.');
      setTimeout(() => setDownloadStatus(null), 3000);
    }
  };

  const handlePrint = () => {
    setActiveTab('summary');
    setTimeout(() => {
      window.print();
    }, 100);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 print:static print:bg-white print:p-0"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-package-modal-title"
    >
      <div
        className="bg-white w-full max-w-5xl max-h-[92vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:border-0 print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (hidden in print) */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2054b0] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="audit-package-modal-title" className="text-base font-bold text-slate-900">
                Enterprise AI Governance Audit Package
              </h2>
              <div className="text-xs text-slate-500 font-mono tabular-nums flex flex-wrap items-center gap-2">
                <span>{auditPackage.reportId}</span>
                <span aria-hidden="true">·</span>
                <span>{auditPackage.integrityChecksum}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'summary'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Printable Summary</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('json')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'json'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>SIEM JSON</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close audit package modal"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-white print:overflow-visible print:p-0">
          {activeTab === 'summary' ? (
            <div id="printable-audit-report" className="space-y-6 text-xs text-slate-800">
              {/* Printable Report Masthead */}
              <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-blue-700">
                    HCAI Compliance Assistant · Enterprise &amp; Edge Governance
                  </p>
                  <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
                    {auditPackage.organizationContext.presetName} Audit Report
                  </h3>
                  <p className="text-xs text-slate-600">
                    Workload: <strong className="text-slate-900">{auditPackage.organizationContext.workloadName}</strong>
                    {' · '}
                    Fleet Scope: <strong className="text-slate-900">{auditPackage.organizationContext.fleetScope}</strong>
                  </p>
                  <p className="text-xs text-slate-500">
                    Human Verifier: {auditPackage.organizationContext.reviewerName}
                  </p>
                </div>

                <div className="text-left sm:text-right font-mono tabular-nums text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    <span className="font-sans font-semibold text-slate-800">Report ID: </span>
                    {auditPackage.reportId}
                  </div>
                  <div>
                    <span className="font-sans font-semibold text-slate-800">Timestamp: </span>
                    {new Date(auditPackage.generatedAt).toLocaleString()}
                  </div>
                  <div>
                    <span className="font-sans font-semibold text-slate-800">Checksum: </span>
                    {auditPackage.integrityChecksum}
                  </div>
                </div>
              </div>

              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                  <span className="text-[11px] text-slate-500 font-medium block">Total Findings</span>
                  <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {auditPackage.summaryMetrics.totalFindings}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-emerald-50/60">
                  <span className="text-[11px] text-emerald-800 font-medium block">Approved Findings</span>
                  <span className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums">
                    {auditPackage.summaryMetrics.approvedCount}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-amber-50/60">
                  <span className="text-[11px] text-amber-800 font-medium block">Dismissed w/ Rationale</span>
                  <span className="text-2xl font-extrabold text-amber-700 font-mono tabular-nums">
                    {auditPackage.summaryMetrics.dismissedCount}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-blue-50/60">
                  <span className="text-[11px] text-blue-800 font-medium block">Mean Model Confidence</span>
                  <span className="text-2xl font-extrabold text-blue-700 font-mono tabular-nums">
                    {auditPackage.summaryMetrics.averageConfidence}%
                  </span>
                </div>
              </div>

              {/* Framework Coverage Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
                  Framework Mapping Summary
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                  {Object.entries(auditPackage.summaryMetrics.frameworkCoverage).map(([fw, count]) => (
                    <div key={fw} className="px-4 py-3 flex items-center justify-between">
                      <span className="font-semibold text-slate-700">{fw}</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {count} {count === 1 ? 'control' : 'controls'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 1: Approved Findings & Active Mitigations */}
              <section className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  1. Approved Findings &amp; Active Mitigations ({auditPackage.approvedFindings.length})
                </h4>
                {auditPackage.approvedFindings.length === 0 ? (
                  <p className="text-slate-500 italic">
                    No findings have been formally approved by a human verifier yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {auditPackage.approvedFindings.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl border border-slate-200 space-y-2 break-inside-avoid"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900">[{item.severity}]</span>
                            <span className="font-mono text-blue-700 font-semibold">
                              {item.frameworkClause}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600">{item.framework}</span>
                          </div>
                          <span className="font-mono tabular-nums text-slate-600">
                            Confidence {item.confidenceScore}% (±{item.uncertaintyMargin}%)
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 text-xs">{item.title}</p>
                        <p className="text-slate-600 leading-relaxed">{item.summary}</p>
                        <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-slate-700">
                          <strong className="text-slate-900">Active Mitigation: </strong>
                          {item.recommendedMitigation}
                        </div>
                        {item.review.remediationNotes.length > 0 && (
                          <div className="pt-1 space-y-1">
                            <span className="font-semibold text-slate-800 block">
                              Remediation Notes:
                            </span>
                            <ul className="list-disc pl-5 space-y-1 text-slate-600">
                              {item.review.remediationNotes.map((note) => (
                                <li key={note.id}>
                                  {note.text}{' '}
                                  <span className="text-slate-400">
                                    ({note.author} · {note.timestamp})
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 2: Dismissed / Overridden Alerts */}
              <section className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  2. Overridden / Dismissed Alerts With Justification ({auditPackage.dismissedFindings.length})
                </h4>
                {auditPackage.dismissedFindings.length === 0 ? (
                  <p className="text-slate-500 italic">
                    No alerts have been overridden or dismissed in this review cycle.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {auditPackage.dismissedFindings.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2 break-inside-avoid"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-700">[{item.severity}]</span>
                            <span className="font-mono text-slate-700 font-semibold">
                              {item.frameworkClause}
                            </span>
                          </div>
                          <span className="text-slate-500">
                            Dismissed by {item.review.reviewedBy} · {item.review.reviewedAt}
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 text-xs">{item.title}</p>
                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-950">
                          <strong>Override Justification: </strong>
                          {item.review.dismissalJustification}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 3: Pending Review Items */}
              <section className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  3. Pending Human Verification ({auditPackage.pendingFindings.length})
                </h4>
                {auditPackage.pendingFindings.length === 0 ? (
                  <p className="text-emerald-700 font-medium">
                    All findings have completed human-in-the-loop review.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Severity</th>
                          <th className="py-2 px-3 font-semibold">Clause</th>
                          <th className="py-2 px-3 font-semibold">Finding</th>
                          <th className="py-2 px-3 font-semibold text-right">Confidence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditPackage.pendingFindings.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 px-3 font-bold text-slate-800">{item.severity}</td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                              {item.frameworkClause}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900">{item.title}</td>
                            <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700">
                              {item.confidenceScore}% (±{item.uncertaintyMargin}%)
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Section 4: Chronological Audit Log */}
              {auditPackage.auditTrail.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                    4. Human-in-the-Loop Audit Trail ({auditPackage.auditTrail.length} events)
                  </h4>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-[11px] text-slate-700 space-y-1.5">
                    {auditPackage.auditTrail.map((evt) => (
                      <div key={evt.id} className="flex flex-wrap gap-2">
                        <span className="text-slate-400">[{evt.timestamp}]</span>
                        <span className="font-bold text-slate-900">{evt.action}</span>
                        <span>{evt.actor}:</span>
                        <span className="text-slate-600">{evt.detail}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    SIEM / Compliance Dashboard JSON Payload
                  </h3>
                  <p className="text-xs text-slate-500">
                    Structured for ingestion into Splunk, Microsoft Sentinel, QRadar, or GRC platforms.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-[55vh] leading-relaxed">
                {formattedJson}
              </pre>
            </div>
          )}
        </div>

        {/* Modal Footer Actions (hidden in print) */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3 print:hidden">
          <div className="text-xs text-slate-500">
            {downloadStatus ? (
              <span className="font-semibold text-emerald-700">{downloadStatus}</span>
            ) : (
              <span>Includes approved findings, override justifications, notes, and SIEM checksum.</span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-xs rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Print Summary</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-xs rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4 text-blue-600" />
              <span>Download HTML</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2054b0] hover:bg-[#19438e] text-white font-semibold text-xs rounded-lg shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileJson className="w-4 h-4" />
              <span>Download SIEM JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

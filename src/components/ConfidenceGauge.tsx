import React, { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { ConfidenceFactor } from '../types/edgeCompliance';

interface ConfidenceGaugeProps {
  confidenceScore: number;
  uncertaintyMargin: number;
  factors: ConfidenceFactor[];
  reviewThreshold: number;
}

/**
 * Interactive Confidence / Uncertainty gauge for HCAI compliance determinations.
 * Visually conveys both point confidence and the +/- uncertainty interval,
 * with an expandable calibration breakdown for human verifiers.
 */
export const ConfidenceGauge: React.FC<ConfidenceGaugeProps> = ({
  confidenceScore,
  uncertaintyMargin,
  factors,
  reviewThreshold,
}) => {
  const [showBreakdown, setShowBreakdown] = useState(false);

  const lowerBound = Math.max(0, confidenceScore - uncertaintyMargin);
  const upperBound = Math.min(100, confidenceScore + uncertaintyMargin);
  const needsHumanEscalation = confidenceScore < reviewThreshold;

  const tone =
    confidenceScore >= 85
      ? {
          stroke: 'text-emerald-600',
          bar: 'bg-emerald-600',
          band: 'bg-emerald-200/80',
          text: 'text-emerald-700',
          label: 'High Confidence',
        }
      : confidenceScore >= 75
        ? {
            stroke: 'text-blue-600',
            bar: 'bg-blue-600',
            band: 'bg-blue-200/80',
            text: 'text-blue-700',
            label: 'Moderate Confidence',
          }
        : {
            stroke: 'text-amber-600',
            bar: 'bg-amber-600',
            band: 'bg-amber-200/80',
            text: 'text-amber-700',
            label: 'Elevated Uncertainty',
          };

  // Semi-circle arc math (radius 22, circumference of semicircle ~69.1)
  const arcLength = 69.1;
  const filledArc = (confidenceScore / 100) * arcLength;

  return (
    <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Compact SVG Semi-Circular Confidence Gauge */}
          <div className="relative w-14 h-9 flex items-end justify-center shrink-0">
            <svg viewBox="0 0 56 32" className="w-14 h-9 overflow-visible" aria-hidden="true">
              <path
                d="M 6 28 A 22 22 0 0 1 50 28"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                className="text-slate-200"
              />
              <path
                d="M 6 28 A 22 22 0 0 1 50 28"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${filledArc} ${arcLength}`}
                className={`${tone.stroke} transition-all duration-300`}
              />
            </svg>
            <span className="absolute bottom-0 text-[11px] font-bold text-slate-900 font-mono tabular-nums">
              {confidenceScore}%
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="font-semibold text-slate-800">Model Confidence</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className={`font-semibold ${tone.text}`}>{tone.label}</span>
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              Interval: {lowerBound}%–{upperBound}% (±{uncertaintyMargin}% uncertainty)
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowBreakdown((prev) => !prev)}
          aria-expanded={showBreakdown}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Info className="w-3.5 h-3.5 text-slate-500" />
          <span>{showBreakdown ? 'Hide Signal' : 'Inspect Signal'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
              showBreakdown ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Linear Confidence + Uncertainty Range Bar */}
      <div className="space-y-1">
        <div className="relative w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
          {/* Uncertainty interval band */}
          <div
            className={`absolute top-0 bottom-0 ${tone.band} transition-all duration-300`}
            style={{
              left: `${lowerBound}%`,
              width: `${Math.max(2, upperBound - lowerBound)}%`,
            }}
          />
          {/* Point estimate indicator */}
          <div
            className={`absolute top-0 bottom-0 left-0 ${tone.bar} rounded-full transition-all duration-300`}
            style={{ width: `${confidenceScore}%` }}
          />
          {/* Human review threshold marker */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-slate-900/70"
            style={{ left: `${reviewThreshold}%` }}
            title={`Human review threshold: ${reviewThreshold}%`}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="font-mono tabular-nums">Threshold: {reviewThreshold}%</span>
          {needsHumanEscalation ? (
            <span className="font-semibold text-amber-700">
              Below threshold — prioritize human verification
            </span>
          ) : (
            <span>Meets automated certainty threshold</span>
          )}
        </div>
      </div>

      {/* Expandable Calibration & Telemetry Provenance Breakdown */}
      {showBreakdown && (
        <div className="pt-2.5 border-t border-slate-200 space-y-2 animate-fadeIn">
          <p className="text-[11px] font-semibold text-slate-700">
            Evidence Signals & Uncertainty Drivers
          </p>
          <div className="divide-y divide-slate-200/70 bg-white border border-slate-200 rounded-lg">
            {factors.map((factor, idx) => (
              <div
                key={idx}
                className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]"
              >
                <div>
                  <span className="font-semibold text-slate-800">{factor.label}</span>
                  <p className="text-slate-500 mt-0.5">{factor.detail}</p>
                </div>
                <span
                  className={`font-semibold whitespace-nowrap shrink-0 ${
                    factor.signalStrength === 'Strong'
                      ? 'text-emerald-700'
                      : factor.signalStrength === 'Moderate'
                        ? 'text-blue-700'
                        : 'text-amber-700'
                  }`}
                >
                  {factor.signalStrength} Signal
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

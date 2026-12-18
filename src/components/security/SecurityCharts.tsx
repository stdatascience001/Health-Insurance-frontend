import React, { useMemo, useState } from "react";
import type {
  CategoryCountItem,
  DateRangePreset,
  SecurityInsightSummary,
  SecurityKpiSummary,
  SuspiciousGranularity,
  TrendBucketPoint,
  TrendGranularity,
} from "../../utils/loginSecurityAnalytics";

const DATE_PRESET_LABELS: Record<DateRangePreset, string> = {
  all: "All Time",
  "24h": "Last 24h",
  "7d": "Last 7 Days",
  "30d": "Last 30 Days",
  custom: "Custom Range",
};

interface ChartSkeletonProps {
  height?: number;
}

const ChartSkeleton: React.FC<ChartSkeletonProps> = ({ height = 240 }) => (
  <div className="sec-chart-skeleton" style={{ height }}>
    <div className="sec-skeleton-shimmer" style={{ width: "40%", height: 14, borderRadius: 6 }} />
    <div className="sec-skeleton-shimmer" style={{ width: "100%", height: height - 56, borderRadius: 12 }} />
    <div className="sec-skeleton-shimmer" style={{ width: "65%", height: 12, borderRadius: 6 }} />
  </div>
);

interface ChartEmptyStateProps {
  title: string;
  subtitle: string;
}

const ChartEmptyState: React.FC<ChartEmptyStateProps> = ({ title, subtitle }) => (
  <div className="sec-chart-empty">
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 3v18h18" />
      <path d="m7 14 4-4 4 3 5-6" />
    </svg>
    <strong>{title}</strong>
    <span>{subtitle}</span>
  </div>
);

function buildNiceYTicks(maxValue: number): { maxTick: number; ticks: number[] } {
  if (maxValue <= 0) return { maxTick: 4, ticks: [0, 1, 2, 3, 4] };
  const rawStep = Math.ceil(maxValue / 4);
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(rawStep, 1))));
  const residual = rawStep / magnitude;
  let stepMultiplier = 1;
  if (residual > 5) stepMultiplier = 10;
  else if (residual > 2) stepMultiplier = 5;
  else if (residual > 1) stepMultiplier = 2;
  const step = Math.max(1, stepMultiplier * magnitude);
  const maxTick = step * 4;
  return {
    maxTick,
    ticks: [0, step, step * 2, step * 3, maxTick],
  };
}

function selectTickIndices(length: number, maxTicks = 7): number[] {
  if (length <= 0) return [];
  if (length <= maxTicks) return Array.from({ length }, (_, idx) => idx);
  const step = Math.ceil((length - 1) / (maxTicks - 1));
  const indices: number[] = [];
  for (let i = 0; i < length; i += step) {
    indices.push(i);
  }
  if (indices[indices.length - 1] !== length - 1) {
    indices.push(length - 1);
  }
  return indices;
}

/* =========================================================================
   CHART A: LOGIN ACTIVITY TRENDS (LINE CHART)
   ========================================================================= */

interface LoginActivityTrendsChartProps {
  data: TrendBucketPoint[];
  granularity: TrendGranularity;
  onGranularityChange: (g: TrendGranularity) => void;
  datePreset: DateRangePreset;
  onDatePresetChange: (preset: DateRangePreset) => void;
  loading: boolean;
}

export const LoginActivityTrendsChart: React.FC<LoginActivityTrendsChartProps> = ({
  data,
  granularity,
  onGranularityChange,
  datePreset,
  onDatePresetChange,
  loading,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const width = 600;
  const height = 248;
  const pad = { top: 18, right: 20, bottom: 34, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = useMemo(() => {
    let max = 0;
    for (const pt of data) {
      if (pt.success > max) max = pt.success;
      if (pt.failed > max) max = pt.failed;
    }
    return max;
  }, [data]);

  const { maxTick, ticks } = useMemo(() => buildNiceYTicks(maxVal), [maxVal]);
  const xTickIndices = useMemo(() => selectTickIndices(data.length, 6), [data.length]);

  const getX = (index: number) => {
    if (data.length <= 1) return pad.left + plotW / 2;
    return pad.left + (index / (data.length - 1)) * plotW;
  };

  const getY = (val: number) => {
    return pad.top + plotH - (val / maxTick) * plotH;
  };

  const { successPath, failedPath } = useMemo(() => {
    if (data.length === 0) return { successPath: "", failedPath: "" };
    const xAt = (idx: number) =>
      data.length <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (data.length - 1)) * plotW;
    const yAt = (val: number) => pad.top + plotH - (val / maxTick) * plotH;

    return {
      successPath: data
        .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${xAt(idx).toFixed(1)} ${yAt(pt.success).toFixed(1)}`)
        .join(" "),
      failedPath: data
        .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${xAt(idx).toFixed(1)} ${yAt(pt.failed).toFixed(1)}`)
        .join(" "),
    };
  }, [data, maxTick, pad.left, pad.top, plotH, plotW]);

  const hoveredPoint = hoveredIndex !== null ? data[hoveredIndex] ?? null : null;

  return (
    <div className="sec-chart-card">
      <div className="sec-chart-head">
        <div>
          <h3 className="sec-chart-title">Login Activity Trends</h3>
          <p className="sec-chart-subtitle">
            Successful vs. failed authentication volume ({DATE_PRESET_LABELS[datePreset]})
          </p>
        </div>

        <div className="sec-chart-controls">
          <select
            className="sec-mini-select"
            aria-label="Trend date range"
            value={datePreset}
            onChange={(e) => onDatePresetChange(e.target.value as DateRangePreset)}
          >
            <option value="all">All Time</option>
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7d</option>
            <option value="30d">Last 30d</option>
            {datePreset === "custom" && <option value="custom">Custom</option>}
          </select>

          <div className="sec-segmented" role="group" aria-label="Trend granularity">
            {(["daily", "weekly", "monthly"] as TrendGranularity[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`sec-seg-btn ${granularity === mode ? "active" : ""}`}
                onClick={() => onGranularityChange(mode)}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <ChartSkeleton height={250} />
      ) : data.length === 0 ? (
        <ChartEmptyState
          title="No trend data for selected filters"
          subtitle="Adjust your search or date range to visualize login trends."
        />
      ) : (
        <div className="sec-chart-canvas-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="sec-svg-chart"
            role="img"
            aria-label="Login Activity Trends line chart"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {/* Horizontal grid lines */}
            {ticks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke="#e7efed"
                    strokeDasharray={tick === 0 ? undefined : "3 4"}
                    strokeWidth="1"
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="#647b79"
                    fontWeight="600"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Hover vertical guide */}
            {hoveredIndex !== null && data[hoveredIndex] && (
              <line
                x1={getX(hoveredIndex)}
                y1={pad.top}
                x2={getX(hoveredIndex)}
                y2={pad.top + plotH}
                stroke="#cbd8d6"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            )}

            {/* Trend lines */}
            {data.length > 1 && (
              <>
                <path
                  d={successPath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={failedPath}
                  fill="none"
                  stroke="#e11d48"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}

            {/* Data point dots */}
            {data.map((pt, idx) => {
              const cx = getX(idx);
              const cySuccess = getY(pt.success);
              const cyFailed = getY(pt.failed);
              const isHovered = hoveredIndex === idx;
              return (
                <g key={pt.key}>
                  <circle
                    cx={cx}
                    cy={cySuccess}
                    r={isHovered ? 5.5 : data.length <= 16 ? 3.5 : 2.2}
                    fill="#059669"
                    stroke="#ffffff"
                    strokeWidth="1.8"
                  />
                  <circle
                    cx={cx}
                    cy={cyFailed}
                    r={isHovered ? 5.5 : data.length <= 16 ? 3.5 : 2.2}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth="1.8"
                  />
                </g>
              );
            })}

            {/* X-axis tick labels */}
            {xTickIndices.map((idx) => {
              const pt = data[idx];
              if (!pt) return null;
              return (
                <text
                  key={pt.key}
                  x={getX(idx)}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#647b79"
                  fontWeight="600"
                >
                  {pt.label}
                </text>
              );
            })}

            {/* Invisible interactive hover columns */}
            {data.map((pt, idx) => {
              const colWidth = data.length <= 1 ? plotW : plotW / data.length;
              const xStart =
                data.length <= 1
                  ? pad.left
                  : Math.max(pad.left, getX(idx) - colWidth / 2);
              return (
                <rect
                  key={`hit-${pt.key}`}
                  x={xStart}
                  y={pad.top}
                  width={colWidth}
                  height={plotH}
                  fill="transparent"
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setHoveredIndex(idx)}
                />
              );
            })}
          </svg>

          {hoveredPoint && hoveredIndex !== null && (
            <div
              className="sec-chart-tooltip"
              style={{
                left: `${Math.min(Math.max((getX(hoveredIndex) / width) * 100, 14), 82)}%`,
              }}
            >
              <div className="sec-tooltip-title">{hoveredPoint.fullLabel}</div>
              <div className="sec-tooltip-row">
                <span className="sec-dot emerald" />
                <span>Successful:</span>
                <strong>{hoveredPoint.success}</strong>
              </div>
              <div className="sec-tooltip-row">
                <span className="sec-dot rose" />
                <span>Failed:</span>
                <strong>{hoveredPoint.failed}</strong>
              </div>
              {hoveredPoint.blocked > 0 && (
                <div className="sec-tooltip-row">
                  <span className="sec-dot slate" />
                  <span>Blocked:</span>
                  <strong>{hoveredPoint.blocked}</strong>
                </div>
              )}
            </div>
          )}

          <div className="sec-chart-legend">
            <span className="sec-legend-item">
              <span className="sec-dot emerald" />
              Successful Logins
            </span>
            <span className="sec-legend-item">
              <span className="sec-dot rose" />
              Failed Logins
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   CHART B: LOGIN STATUS DISTRIBUTION (DONUT CHART)
   ========================================================================= */

interface LoginStatusDonutChartProps {
  kpis: SecurityKpiSummary;
  loading: boolean;
}

interface DonutSlice {
  key: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export const LoginStatusDonutChart: React.FC<LoginStatusDonutChartProps> = ({
  kpis,
  loading,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const slices = useMemo<DonutSlice[]>(() => {
    const total = kpis.totalAttempts;
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);

    const list: DonutSlice[] = [
      {
        key: "success",
        label: "Successful",
        count: kpis.successfulLogins,
        percentage: pct(kpis.successfulLogins),
        color: "#059669",
      },
      {
        key: "failed",
        label: "Failed",
        count: kpis.failedLogins,
        percentage: pct(kpis.failedLogins),
        color: "#e11d48",
      },
    ];

    if (kpis.blockedAttempts > 0) {
      list.push({
        key: "blocked",
        label: "Blocked",
        count: kpis.blockedAttempts,
        percentage: pct(kpis.blockedAttempts),
        color: "#d97706",
      });
    }

    const accounted = kpis.successfulLogins + kpis.failedLogins + kpis.blockedAttempts;
    const otherCount = Math.max(0, total - accounted);
    if (otherCount > 0) {
      list.push({
        key: "other",
        label: "Other",
        count: otherCount,
        percentage: pct(otherCount),
        color: "#64748b",
      });
    }

    return list;
  }, [kpis]);

  const radius = 72;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    const total = kpis.totalAttempts;
    let cumulative = 0;
    return slices
      .filter((s) => s.count > 0)
      .map((slice) => {
        const fraction = total > 0 ? slice.count / total : 0;
        const dashLength = fraction * circumference;
        const offset = -cumulative * circumference;
        cumulative += fraction;
        return {
          ...slice,
          dashLength,
          offset,
        };
      });
  }, [slices, kpis.totalAttempts, circumference]);

  const activeSlice = hoveredKey
    ? slices.find((s) => s.key === hoveredKey) ?? null
    : null;

  return (
    <div className="sec-chart-card">
      <div className="sec-chart-head">
        <div>
          <h3 className="sec-chart-title">Login Status Distribution</h3>
          <p className="sec-chart-subtitle">
            Proportional breakdown of authentication outcomes
          </p>
        </div>
        <span className="sec-pill-neutral">{kpis.totalAttempts} total</span>
      </div>

      {loading ? (
        <ChartSkeleton height={250} />
      ) : kpis.totalAttempts === 0 ? (
        <ChartEmptyState
          title="No status records available"
          subtitle="Authentication outcome distribution will appear when records match."
        />
      ) : (
        <div className="sec-donut-layout">
          <div className="sec-donut-svg-wrap">
            <svg
              viewBox="0 0 200 200"
              className="sec-donut-svg"
              role="img"
              aria-label="Login Status Distribution donut chart"
              onMouseLeave={() => setHoveredKey(null)}
            >
              {/* Base track */}
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#eef3f2"
                strokeWidth={strokeWidth}
              />

              {segments.map((seg) => {
                const isHovered = hoveredKey === seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    transform="rotate(-90 100 100)"
                    style={{
                      cursor: "pointer",
                      transition: "stroke-width 0.16s ease, opacity 0.16s ease",
                      opacity: hoveredKey && !isHovered ? 0.55 : 1,
                    }}
                    onMouseEnter={() => setHoveredKey(seg.key)}
                  />
                );
              })}

              {/* Center readout */}
              <text
                x="100"
                y="95"
                textAnchor="middle"
                fontSize="24"
                fontWeight="800"
                fill="#0f2321"
              >
                {activeSlice ? activeSlice.count : kpis.totalAttempts}
              </text>
              <text
                x="100"
                y="114"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#647b79"
              >
                {activeSlice
                  ? `${activeSlice.label} (${activeSlice.percentage}%)`
                  : "Total Attempts"}
              </text>
            </svg>
          </div>

          <div className="sec-donut-legend">
            {slices.map((slice) => (
              <div
                key={slice.key}
                className={`sec-donut-legend-row ${hoveredKey === slice.key ? "hovered" : ""}`}
                onMouseEnter={() => setHoveredKey(slice.key)}
                onMouseLeave={() => setHoveredKey(null)}
              >
                <div className="sec-donut-legend-left">
                  <span className="sec-dot" style={{ background: slice.color }} />
                  <span className="sec-donut-label">{slice.label}</span>
                </div>
                <div className="sec-donut-legend-right">
                  <strong>{slice.count}</strong>
                  <span>{slice.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   CHART C: AUTHENTICATION METHOD DISTRIBUTION (BAR CHART)
   ========================================================================= */

interface AuthMethodBarChartProps {
  data: CategoryCountItem[];
  loading: boolean;
}

const METHOD_COLORS = ["#0e8a82", "#0284c7", "#4f46e5", "#059669", "#d97706"];

export const AuthMethodBarChart: React.FC<AuthMethodBarChartProps> = ({
  data,
  loading,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 240;
  const pad = { top: 24, right: 18, bottom: 38, left: 40 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = useMemo(() => {
    let max = 0;
    for (const item of data) {
      if (item.count > max) max = item.count;
    }
    return max;
  }, [data]);

  const { maxTick, ticks } = useMemo(() => buildNiceYTicks(maxVal), [maxVal]);

  const hoveredItem = hoveredIdx !== null ? data[hoveredIdx] ?? null : null;

  return (
    <div className="sec-chart-card">
      <div className="sec-chart-head">
        <div>
          <h3 className="sec-chart-title">Authentication Method Distribution</h3>
          <p className="sec-chart-subtitle">
            Login attempts grouped dynamically by authentication provider
          </p>
        </div>
        <span className="sec-pill-neutral">{data.length} method{data.length === 1 ? "" : "s"}</span>
      </div>

      {loading ? (
        <ChartSkeleton height={240} />
      ) : data.length === 0 ? (
        <ChartEmptyState
          title="No authentication method data"
          subtitle="Method counts will appear once matching login events exist."
        />
      ) : (
        <div className="sec-chart-canvas-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="sec-svg-chart"
            role="img"
            aria-label="Authentication Method Distribution bar chart"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {ticks.map((tick) => {
              const y = pad.top + plotH - (tick / maxTick) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke="#e7efed"
                    strokeDasharray={tick === 0 ? undefined : "3 4"}
                    strokeWidth="1"
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="#647b79"
                    fontWeight="600"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {data.map((item, idx) => {
              const slotW = plotW / data.length;
              const barW = Math.min(58, Math.max(26, slotW * 0.46));
              const x = pad.left + idx * slotW + (slotW - barW) / 2;
              const barH = (item.count / maxTick) * plotH;
              const y = pad.top + plotH - barH;
              const color = METHOD_COLORS[idx % METHOD_COLORS.length];
              const isHovered = hoveredIdx === idx;

              return (
                <g
                  key={item.key}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={Math.max(barH, 2)}
                    rx="7"
                    fill={color}
                    opacity={hoveredIdx !== null && !isHovered ? 0.55 : 1}
                  />
                  <text
                    x={x + barW / 2}
                    y={Math.max(pad.top - 4, y - 6)}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0f2321"
                  >
                    {item.count}
                  </text>
                  <text
                    x={x + barW / 2}
                    y={height - 12}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#334d4a"
                  >
                    {item.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredItem && hoveredIdx !== null && (
            <div
              className="sec-chart-tooltip"
              style={{
                left: `${Math.min(Math.max(((hoveredIdx + 0.5) / data.length) * 100, 18), 80)}%`,
              }}
            >
              <div className="sec-tooltip-title">{hoveredItem.label}</div>
              <div className="sec-tooltip-row">
                <span>Total Attempts:</span>
                <strong>
                  {hoveredItem.count} ({hoveredItem.percentage}%)
                </strong>
              </div>
              <div className="sec-tooltip-row">
                <span className="sec-dot emerald" />
                <span>Successful:</span>
                <strong>{hoveredItem.successCount ?? 0}</strong>
              </div>
              <div className="sec-tooltip-row">
                <span className="sec-dot rose" />
                <span>Failed:</span>
                <strong>{hoveredItem.failedCount ?? 0}</strong>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   CHART D: SUSPICIOUS ACTIVITY TRENDS (AREA CHART)
   ========================================================================= */

interface SuspiciousActivityTrendsChartProps {
  data: TrendBucketPoint[];
  granularity: SuspiciousGranularity;
  onGranularityChange: (g: SuspiciousGranularity) => void;
  datePreset: DateRangePreset;
  onDatePresetChange: (preset: DateRangePreset) => void;
  loading: boolean;
}

export const SuspiciousActivityTrendsChart: React.FC<SuspiciousActivityTrendsChartProps> = ({
  data,
  granularity,
  onGranularityChange,
  datePreset,
  onDatePresetChange,
  loading,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const width = 560;
  const height = 240;
  const pad = { top: 20, right: 20, bottom: 34, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = useMemo(() => {
    let max = 0;
    for (const pt of data) {
      if (pt.suspicious > max) max = pt.suspicious;
    }
    return max;
  }, [data]);

  const totalSuspicious = useMemo(
    () => data.reduce((sum, pt) => sum + pt.suspicious, 0),
    [data]
  );

  const { maxTick, ticks } = useMemo(() => buildNiceYTicks(maxVal), [maxVal]);
  const xTickIndices = useMemo(() => selectTickIndices(data.length, 6), [data.length]);

  const getX = (index: number) => {
    if (data.length <= 1) return pad.left + plotW / 2;
    return pad.left + (index / (data.length - 1)) * plotW;
  };

  const getY = (val: number) => pad.top + plotH - (val / maxTick) * plotH;

  const { linePath, areaPath } = useMemo(() => {
    if (data.length === 0) return { linePath: "", areaPath: "" };
    const xAt = (idx: number) =>
      data.length <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (data.length - 1)) * plotW;
    const yAt = (val: number) => pad.top + plotH - (val / maxTick) * plotH;

    const line = data
      .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${xAt(idx).toFixed(1)} ${yAt(pt.suspicious).toFixed(1)}`)
      .join(" ");

    if (data.length <= 1) {
      return { linePath: line, areaPath: "" };
    }

    const baselineY = (pad.top + plotH).toFixed(1);
    const firstX = xAt(0).toFixed(1);
    const lastX = xAt(data.length - 1).toFixed(1);
    return {
      linePath: line,
      areaPath: `${line} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`,
    };
  }, [data, maxTick, pad.left, pad.top, plotH, plotW]);

  const hoveredPoint = hoveredIndex !== null ? data[hoveredIndex] ?? null : null;

  return (
    <div className="sec-chart-card">
      <div className="sec-chart-head">
        <div>
          <h3 className="sec-chart-title">Suspicious Activity Trends</h3>
          <p className="sec-chart-subtitle">
            Flagged suspicious events over time ({totalSuspicious} flagged)
          </p>
        </div>

        <div className="sec-chart-controls">
          <select
            className="sec-mini-select"
            aria-label="Suspicious activity date range"
            value={datePreset}
            onChange={(e) => onDatePresetChange(e.target.value as DateRangePreset)}
          >
            <option value="all">All Time</option>
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7d</option>
            <option value="30d">Last 30d</option>
            {datePreset === "custom" && <option value="custom">Custom</option>}
          </select>

          <div className="sec-segmented" role="group" aria-label="Suspicious trend granularity">
            {(["daily", "weekly"] as SuspiciousGranularity[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`sec-seg-btn ${granularity === mode ? "active" : ""}`}
                onClick={() => onGranularityChange(mode)}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <ChartSkeleton height={240} />
      ) : data.length === 0 ? (
        <ChartEmptyState
          title="No activity in selected range"
          subtitle="Adjust filters or date range to monitor suspicious activity spikes."
        />
      ) : (
        <div className="sec-chart-canvas-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="sec-svg-chart"
            role="img"
            aria-label="Suspicious Activity Trends area chart"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <defs>
              <linearGradient id="suspiciousAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d97706" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#d97706" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {ticks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke="#e7efed"
                    strokeDasharray={tick === 0 ? undefined : "3 4"}
                    strokeWidth="1"
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="#647b79"
                    fontWeight="600"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {hoveredIndex !== null && data[hoveredIndex] && (
              <line
                x1={getX(hoveredIndex)}
                y1={pad.top}
                x2={getX(hoveredIndex)}
                y2={pad.top + plotH}
                stroke="#f59e0b"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            )}

            {data.length > 1 && (
              <>
                <path d={areaPath} fill="url(#suspiciousAreaGradient)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}

            {data.map((pt, idx) => {
              const cx = getX(idx);
              const cy = getY(pt.suspicious);
              const isHovered = hoveredIndex === idx;
              return (
                <circle
                  key={pt.key}
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 5.5 : pt.suspicious > 0 ? 3.8 : 2.2}
                  fill={pt.suspicious > 0 ? "#d97706" : "#cbd8d6"}
                  stroke="#ffffff"
                  strokeWidth="1.8"
                />
              );
            })}

            {xTickIndices.map((idx) => {
              const pt = data[idx];
              if (!pt) return null;
              return (
                <text
                  key={pt.key}
                  x={getX(idx)}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#647b79"
                  fontWeight="600"
                >
                  {pt.label}
                </text>
              );
            })}

            {data.map((pt, idx) => {
              const colWidth = data.length <= 1 ? plotW : plotW / data.length;
              const xStart =
                data.length <= 1
                  ? pad.left
                  : Math.max(pad.left, getX(idx) - colWidth / 2);
              return (
                <rect
                  key={`hit-${pt.key}`}
                  x={xStart}
                  y={pad.top}
                  width={colWidth}
                  height={plotH}
                  fill="transparent"
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setHoveredIndex(idx)}
                />
              );
            })}
          </svg>

          {hoveredPoint && hoveredIndex !== null && (
            <div
              className="sec-chart-tooltip"
              style={{
                left: `${Math.min(Math.max((getX(hoveredIndex) / width) * 100, 14), 82)}%`,
              }}
            >
              <div className="sec-tooltip-title">{hoveredPoint.fullLabel}</div>
              <div className="sec-tooltip-row">
                <span className="sec-dot amber" />
                <span>Suspicious Events:</span>
                <strong>{hoveredPoint.suspicious}</strong>
              </div>
              <div className="sec-tooltip-row">
                <span>Total Attempts:</span>
                <strong>{hoveredPoint.total}</strong>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   ADDITIONAL SECURITY INSIGHTS (TOP FAILED IPS, FAILURE REASONS, CLIENT ENV)
   ========================================================================= */

interface SecurityInsightsSectionProps {
  insights: SecurityInsightSummary;
  loading: boolean;
}

export const SecurityInsightsSection: React.FC<SecurityInsightsSectionProps> = ({
  insights,
  loading,
}) => {
  const [envTab, setEnvTab] = useState<"browser" | "os" | "device">("browser");

  const activeEnvList =
    envTab === "browser"
      ? insights.browsers
      : envTab === "os"
      ? insights.operatingSystems
      : insights.devices;

  return (
    <div className="sec-insights-grid">
      {/* Top IPs generating failed login attempts */}
      <div className="sec-insight-card">
        <div className="sec-insight-head">
          <h4>Top IPs with Failed Logins</h4>
          <span className="sec-pill-neutral">{insights.topFailedIps.length}</span>
        </div>
        {loading ? (
          <ChartSkeleton height={130} />
        ) : insights.topFailedIps.length === 0 ? (
          <p className="sec-insight-empty">No failed IP addresses in current view.</p>
        ) : (
          <ul className="sec-insight-list">
            {insights.topFailedIps.map((item) => (
              <li key={item.key} className="sec-insight-item">
                <div className="sec-insight-row-top">
                  <code className="sec-mono-chip">{item.label}</code>
                  <span className="sec-insight-count">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
                <div className="sec-progress-track">
                  <div
                    className="sec-progress-fill rose"
                    style={{ width: `${Math.min(100, item.percentage)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Most common failure reasons */}
      <div className="sec-insight-card">
        <div className="sec-insight-head">
          <h4>Common Failure Reasons</h4>
          <span className="sec-pill-neutral">{insights.topFailureReasons.length}</span>
        </div>
        {loading ? (
          <ChartSkeleton height={130} />
        ) : insights.topFailureReasons.length === 0 ? (
          <p className="sec-insight-empty">No failure reasons recorded in current view.</p>
        ) : (
          <ul className="sec-insight-list">
            {insights.topFailureReasons.map((item) => (
              <li key={item.key} className="sec-insight-item">
                <div className="sec-insight-row-top">
                  <span className="sec-insight-label" title={item.label}>
                    {item.label}
                  </span>
                  <span className="sec-insight-count">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
                <div className="sec-progress-track">
                  <div
                    className="sec-progress-fill amber"
                    style={{ width: `${Math.min(100, item.percentage)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Browser / OS / Device breakdown */}
      <div className="sec-insight-card">
        <div className="sec-insight-head">
          <h4>Client Environment</h4>
          <div className="sec-segmented" role="group" aria-label="Client breakdown dimension">
            <button
              type="button"
              className={`sec-seg-btn ${envTab === "browser" ? "active" : ""}`}
              onClick={() => setEnvTab("browser")}
            >
              Browser
            </button>
            <button
              type="button"
              className={`sec-seg-btn ${envTab === "os" ? "active" : ""}`}
              onClick={() => setEnvTab("os")}
            >
              OS
            </button>
            <button
              type="button"
              className={`sec-seg-btn ${envTab === "device" ? "active" : ""}`}
              onClick={() => setEnvTab("device")}
            >
              Device
            </button>
          </div>
        </div>
        {loading ? (
          <ChartSkeleton height={130} />
        ) : activeEnvList.length === 0 ? (
          <p className="sec-insight-empty">No client telemetry available in current view.</p>
        ) : (
          <ul className="sec-insight-list">
            {activeEnvList.map((item) => (
              <li key={item.key} className="sec-insight-item">
                <div className="sec-insight-row-top">
                  <span className="sec-insight-label" title={item.label}>
                    {item.label}
                  </span>
                  <span className="sec-insight-count">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
                <div className="sec-progress-track">
                  <div
                    className="sec-progress-fill teal"
                    style={{ width: `${Math.min(100, item.percentage)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

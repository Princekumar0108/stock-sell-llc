import React, { useState } from 'react';

export interface ChartDatum {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
}

export const MiniSparkline: React.FC<{
  values: number[];
  color?: string;
}> = ({ values, color = '#0A224E' }) => {
  const safeValues = values.length >= 2 ? values : [2, 4, 3, 6, 5, 8];
  const max = Math.max(1, ...safeValues);
  const min = Math.min(...safeValues);
  const span = Math.max(1, max - min);
  const w = 72;
  const h = 24;

  const pts = safeValues.map((v, i) => {
    const x = (i / (safeValues.length - 1)) * (w - 4) + 2;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return `${x},${y}`;
  });

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-[72px] h-6 overflow-visible shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(' ')}
      />
    </svg>
  );
};

export const SimpleBarChart: React.FC<{
  title: string;
  data: ChartDatum[];
  prefix?: string;
  accentColor?: string;
}> = ({ title, data, prefix = '', accentColor = '#0A224E' }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((a, b) => a + b.value, 0);

  return (
    <div className="bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] hover:border-slate-300/90 admin-dark:hover:border-slate-600/80 p-5 flex flex-col justify-between gap-4 transition-all">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#0A224E] admin-dark:text-slate-100">{title}</h3>
          <p className="text-[11px] text-slate-500 admin-dark:text-slate-400 mt-0.5">
            {data.length > 0 ? `${data.length} active periods` : 'Awaiting records'}
          </p>
        </div>
        <span className="text-sm font-mono-tabular font-extrabold text-[#0A224E] admin-dark:text-blue-300">
          {prefix}{total.toLocaleString()}
        </span>
      </div>
      {data.length === 0 ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 admin-dark:border-slate-700 rounded-lg bg-slate-50/60 admin-dark:bg-slate-800/40">
          <p className="text-xs text-slate-400">No records in selected period</p>
        </div>
      ) : (
        <div className="h-44 flex items-end gap-2.5 pt-6 relative">
          {data.map((item, idx) => {
            const pct = Math.max(10, Math.round((item.value / max) * 100));
            const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
            const isHovered = hoveredIdx === idx;
            const barColor = item.color || accentColor;
            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex-1 flex flex-col items-center gap-1.5 min-w-0 relative"
              >
                {isHovered && (
                  <div className="absolute -top-8 z-10 px-2.5 py-1 rounded-md bg-[#071842] text-white text-[10px] font-mono-tabular whitespace-nowrap shadow-lg pointer-events-none">
                    {item.label}: {prefix}{item.value.toLocaleString()} ({share}%)
                  </div>
                )}
                <span className="text-[10px] font-mono-tabular font-semibold text-slate-600 admin-dark:text-slate-300 truncate">
                  {prefix}{item.value.toLocaleString()}
                </span>
                <div className="w-full h-28 bg-slate-100/90 admin-dark:bg-slate-800 rounded-lg flex items-end overflow-hidden p-1">
                  <div
                    className="w-full rounded-md transition-all duration-200"
                    style={{
                      height: `${pct}%`,
                      background: `linear-gradient(180deg, ${barColor} 0%, ${barColor}CC 100%)`,
                      opacity: hoveredIdx !== null && !isHovered ? 0.45 : 1,
                      transform: isHovered ? 'scaleY(1.03)' : 'scaleY(1)',
                      transformOrigin: 'bottom',
                    }}
                  />
                </div>
                <span className="text-[10px] font-semibold text-slate-500 admin-dark:text-slate-400 truncate w-full text-center">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SimpleLineChart: React.FC<{
  title: string;
  data: ChartDatum[];
  strokeColor?: string;
}> = ({ title, data, strokeColor = '#EA580C' }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((a, b) => a + b.value, 0);
  const width = 340;
  const height = 124;
  const padX = 16;
  const padTop = 20;
  const padBottom = 18;

  const points = data.map((d, i) => {
    const x = data.length <= 1 ? width / 2 : (i / (data.length - 1)) * (width - padX * 2) + padX;
    const y = height - padBottom - (d.value / max) * (height - padTop - padBottom);
    return { x, y, ...d };
  });

  // Smooth cubic bezier curve helper
  const buildSmoothPath = (pts: typeof points): string => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
    let d = `M ${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      d += ` C ${cpX},${p0.y} ${cpX},${p1.y} ${p1.x},${p1.y}`;
    }
    return d;
  };

  const smoothLinePath = buildSmoothPath(points);
  const areaPath =
    points.length > 1
      ? `${smoothLinePath} L ${points[points.length - 1].x},${height - padBottom} L ${points[0].x},${height - padBottom} Z`
      : '';

  const gradId = `areaGrad_${title.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] hover:border-slate-300/90 admin-dark:hover:border-slate-600/80 p-5 flex flex-col justify-between gap-4 transition-all">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#0A224E] admin-dark:text-slate-100">{title}</h3>
          <p className="text-[11px] text-slate-500 admin-dark:text-slate-400 mt-0.5">Trend across recent entries</p>
        </div>
        <span className="text-sm font-mono-tabular font-extrabold text-[#0A224E] admin-dark:text-blue-300">
          {total.toLocaleString()}
        </span>
      </div>
      {data.length === 0 ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 admin-dark:border-slate-700 rounded-lg bg-slate-50/60 admin-dark:bg-slate-800/40">
          <p className="text-xs text-slate-400">No records in selected period</p>
        </div>
      ) : (
        <div>
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75, 1].map((frac) => {
              const yLine = height - padBottom - frac * (height - padTop - padBottom);
              return (
                <line
                  key={frac}
                  x1={padX}
                  y1={yLine}
                  x2={width - padX}
                  y2={yLine}
                  stroke="currentColor"
                  className="text-slate-100 admin-dark:text-slate-800"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}
            <line
              x1={padX}
              y1={height - padBottom}
              x2={width - padX}
              y2={height - padBottom}
              stroke="currentColor"
              className="text-slate-200 admin-dark:text-slate-700"
              strokeWidth="1"
            />
            {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
            {smoothLinePath && points.length > 1 && (
              <path
                d={smoothLinePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}
            {points.map((p, idx) => {
              const isHovered = hoveredIdx === idx;
              return (
                <g
                  key={p.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  {isHovered && (
                    <line
                      x1={p.x}
                      y1={padTop}
                      x2={p.x}
                      y2={height - padBottom}
                      stroke={strokeColor}
                      strokeOpacity="0.35"
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 6 : 4}
                    fill="#FFFFFF"
                    stroke={strokeColor}
                    strokeWidth={isHovered ? 3 : 2.5}
                  />
                  <text
                    x={p.x}
                    y={p.y - 10}
                    textAnchor="middle"
                    fontSize={isHovered ? '11' : '9'}
                    fill="currentColor"
                    className="text-[#0A224E] admin-dark:text-slate-200"
                    fontWeight="700"
                  >
                    {p.value}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="flex justify-between text-[10px] font-medium text-slate-500 admin-dark:text-slate-400 px-2 pt-1">
            {data.map((d) => (
              <span key={d.label} className="truncate">{d.label}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const HorizontalBreakdownCard: React.FC<{
  title: string;
  data: ChartDatum[];
  prefix?: string;
}> = ({ title, data, prefix = '' }) => {
  const total = Math.max(1, data.reduce((a, b) => a + b.value, 0));
  const rawTotal = data.reduce((a, b) => a + b.value, 0);

  return (
    <div className="bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] hover:border-slate-300/90 admin-dark:hover:border-slate-600/80 p-5 flex flex-col justify-between gap-4 transition-all">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-bold text-[#0A224E] admin-dark:text-slate-100">{title}</h3>
        <span className="text-xs font-mono-tabular font-bold text-slate-500 admin-dark:text-slate-400">
          {prefix}{rawTotal.toLocaleString()}
        </span>
      </div>
      {data.length === 0 ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 admin-dark:border-slate-700 rounded-lg bg-slate-50/60 admin-dark:bg-slate-800/40">
          <p className="text-xs text-slate-400">No data available</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((d) => {
            const pct = Math.round((d.value / total) * 100);
            return (
              <div key={d.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-700 admin-dark:text-slate-300 truncate">{d.label}</span>
                  <span className="font-mono-tabular font-bold text-[#0A224E] admin-dark:text-slate-100 shrink-0">
                    {prefix}{d.value.toLocaleString()} · {pct}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 admin-dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: d.color || '#1D4ED8' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const DonutBreakdownCard: React.FC<{
  title: string;
  data: ChartDatum[];
  prefix?: string;
}> = ({ title, data, prefix = '' }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = data.reduce((a, b) => a + b.value, 0);
  const safeTotal = Math.max(1, total);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const defaultColors = ['#1D4ED8', '#EA580C', '#0A224E', '#16A34A', '#D97706', '#64748B'];

  let cumulativeOffset = 0;
  const segments = data.map((item, idx) => {
    const fraction = item.value / safeTotal;
    const strokeLength = fraction * circumference;
    const offset = -cumulativeOffset;
    cumulativeOffset += strokeLength;
    return {
      ...item,
      color: item.color || defaultColors[idx % defaultColors.length],
      strokeLength,
      offset,
      pct: Math.round(fraction * 100),
    };
  });

  const activeSegment = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] hover:border-slate-300/90 admin-dark:hover:border-slate-600/80 p-5 flex flex-col justify-between gap-4 transition-all">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-bold text-[#0A224E] admin-dark:text-slate-100">{title}</h3>
        <span className="text-xs font-mono-tabular font-bold text-slate-500 admin-dark:text-slate-400">
          {prefix}{total.toLocaleString()}
        </span>
      </div>

      {data.length === 0 ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 admin-dark:border-slate-700 rounded-lg bg-slate-50/60 admin-dark:bg-slate-800/40">
          <p className="text-xs text-slate-400">No distribution data</p>
        </div>
      ) : (
        <div className="flex items-center gap-5">
          <div className="relative w-28 h-28 shrink-0">
            <svg viewBox="0 0 112 112" className="w-28 h-28 -rotate-90">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="currentColor"
                className="text-slate-100 admin-dark:text-slate-800"
                strokeWidth="14"
              />
              {segments.map((seg, idx) => (
                <circle
                  key={seg.label}
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredIdx === idx ? '16' : '14'}
                  strokeDasharray={`${seg.strokeLength} ${circumference}`}
                  strokeDashoffset={seg.offset}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="transition-all duration-150 cursor-pointer"
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
              <span className="text-xs font-mono-tabular font-extrabold text-[#0A224E] admin-dark:text-slate-100 truncate max-w-full">
                {activeSegment ? `${activeSegment.pct}%` : `${prefix}${total.toLocaleString()}`}
              </span>
              <span className="text-[10px] text-slate-500 admin-dark:text-slate-400 truncate max-w-full">
                {activeSegment ? activeSegment.label : 'Total'}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-2 min-w-0">
            {segments.slice(0, 5).map((seg, idx) => (
              <div
                key={seg.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex items-center justify-between gap-2 text-xs cursor-default"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="font-medium text-slate-700 admin-dark:text-slate-300 truncate">{seg.label}</span>
                </div>
                <span className="font-mono-tabular font-bold text-[#0A224E] admin-dark:text-slate-100 shrink-0">
                  {prefix}{seg.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

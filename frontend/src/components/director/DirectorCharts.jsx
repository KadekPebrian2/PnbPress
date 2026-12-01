import React, { useId } from 'react';

export function SvgLineChart({
  sets = [[12, 18, 24, 32, 28, 45]],
  cols = ['#1e3a8a', '#3b82f6'],
  labels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun'],
  width = 520,
  height = 210
}) {
  const safeSets = Array.isArray(sets) && sets.length > 0 && Array.isArray(sets[0]) ? sets : [[12, 18, 24, 32, 28, 45]];
  const safeLabels = Array.isArray(labels) && labels.length > 0 ? labels : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun'];
  const n = safeSets[0].length || 1;
  const mx = Math.max(...safeSets.flat(), 10) * 1.15;
  const x = (i) => 30 + (i * (width - 60)) / Math.max(1, n - 1);
  const y = (k) => height - 28 - (k / mx) * (height - 50);

  const path = (d) => {
    if (!Array.isArray(d) || d.length === 0) return '';
    let p = `M${x(0)},${y(d[0])}`;
    for (let i = 1; i < n; i++) {
      const m = (x(i - 1) + x(i)) / 2;
      p += ` C${m},${y(d[i - 1])} ${m},${y(d[i])} ${x(i)},${y(d[i])}`;
    }
    return p;
  };

  const gradId = useId();

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={cols[0]} stopOpacity="0.25" />
          <stop offset="1" stopColor={cols[0]} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2].map((i) => {
        const yLine = 20 + (i * (height - 50)) / 2;
        return <line key={i} x1="30" x2={width - 30} y1={yLine} y2={yLine} stroke="#eef0f5" />;
      })}
      <path d={`${path(safeSets[0])} L${x(n - 1)},${height - 28} L${x(0)},${height - 28}Z`} fill={`url(#${gradId})`} />
      {safeSets.map((d, j) => (
        <g key={j}>
          <path d={path(d)} fill="none" stroke={cols[j] || '#1e3a8a'} strokeWidth="2.5" strokeLinecap="round" />
          {d.map((k, i) => (
            <circle key={i} cx={x(i)} cy={y(k)} r="3.5" fill="#fff" stroke={cols[j] || '#1e3a8a'} strokeWidth="2" />
          ))}
        </g>
      ))}
      {safeLabels.map((t, i) => (
        <text key={i} x={x(i)} y={height - 8} textAnchor="middle" style={{ fontSize: '11px', fill: '#64748b' }}>
          {t}
        </text>
      ))}
    </svg>
  );
}

export function SvgBarChart({
  a = [15, 25, 35, 20],
  b,
  labels = ['TI', 'TM', 'TE', 'TS'],
  width = 520,
  height = 210,
  c2 = '#93a8e6'
}) {
  const safeA = Array.isArray(a) && a.length > 0 ? a : [15, 25, 35, 20];
  const safeLabels = Array.isArray(labels) && labels.length > 0 ? labels : ['TI', 'TM', 'TE', 'TS'];
  const allVals = [...safeA, ...(Array.isArray(b) ? b : [])];
  const mx = Math.max(...allVals, 10) * 1.15;
  const n = safeA.length || 1;
  const g = (width - 60) / n;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img">
      {[0, 1, 2].map((i) => {
        const yLine = 20 + (i * (height - 50)) / 2;
        return <line key={i} x1="30" x2={width - 30} y1={yLine} y2={yLine} stroke="#eef0f5" />;
      })}
      {safeA.map((k, i) => {
        const bw = b ? g * 0.3 : g * 0.5;
        const x = 30 + i * g + (g - (b ? bw * 2 + 3 : bw)) / 2;
        const h1 = (k / mx) * (height - 50);
        const h2 = b && b[i] ? (b[i] / mx) * (height - 50) : 0;

        return (
          <g key={i}>
            <rect x={x} y={height - 28 - h1} width={bw} height={h1} rx="4" fill="#1e3a8a" />
            {b && <rect x={x + bw + 3} y={height - 28 - h2} width={bw} height={h2} rx="4" fill={c2} />}
            <text x={x + (b ? bw + 1.5 : bw / 2)} y={height - 8} textAnchor="middle" style={{ fontSize: '11px', fill: '#64748b' }}>
              {safeLabels[i] || ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function SvgDonutChart({ percentages = [68, 22, 10], colors = ['#1e3a8a', '#3b82f6', '#93c5fd', '#cbd5e1'] }) {
  const r = 52;
  const C = 2 * Math.PI * r;
  let o = 0;
  const safePercentages = Array.isArray(percentages) && percentages.length > 0 ? percentages : [68, 22, 10];

  return (
    <svg viewBox="0 0 140 140" width="150" role="img" style={{ display: 'block', margin: 'auto' }}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#eef0f5" strokeWidth="18" />
      {safePercentages.map((k, i) => {
        const l = (C * k) / 100;
        const elem = (
          <circle
            key={i}
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={colors[i] || '#1e3a8a'}
            strokeWidth="18"
            strokeDasharray={`${Math.max(0, l - 2)} ${Math.max(0, C - l + 2)}`}
            strokeDashoffset={-o}
            transform="rotate(-90 70 70)"
          />
        );
        o += l;
        return elem;
      })}
      <text x="70" y="68" textAnchor="middle" style={{ font: '800 20px Inter, sans-serif', fill: '#111827' }}>
        100%
      </text>
      <text x="70" y="84" textAnchor="middle" style={{ font: '500 11px Inter, sans-serif', fill: '#6b7280' }}>
        Terdaftar
      </text>
    </svg>
  );
}

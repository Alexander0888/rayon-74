import { useMemo } from 'react';
import { holidayOrders as copy, orders } from '../../content/fr.js';
import { quantityLabel } from '../orders/ordersData.js';
import { chartLayout, TrendFrame } from '../waste/WasteTrend.jsx';
import { longDay, shortDay } from '../waste/wasteFormat.js';
import { chartDates, formatNumber } from './holidayData.js';

const unitColors = { boxes: '#43836d', pieces: '#d69855' };
const totalColor = '#294d43';

function StackedArea({ marks, x, y, box, halfWidth }) {
  const first = marks[0];
  const samples = marks.length === 1 ? [
    { ...first, x: Math.max(box.x, x(first.index) - halfWidth) },
    { ...first, x: Math.min(box.right, x(first.index) + halfWidth) },
  ] : marks.map((point) => ({ ...point, x: x(point.index) }));
  const boxesEdge = samples.map((p) => `${p.x},${y(p.boxes)}`);
  const totalEdge = samples.map((p) => `${p.x},${y(p.amount)}`);
  const baseline = y(0);
  return <g className="holiday-stack">
    <polygon className="holiday-boxes" fill={unitColors.boxes}
      points={[`${samples[0].x},${baseline}`, ...boxesEdge, `${samples.at(-1).x},${baseline}`].join(' ')} />
    <polygon className="holiday-pieces" fill={unitColors.pieces}
      points={[...totalEdge, ...boxesEdge.reverse()].join(' ')} />
  </g>;
}

function deliveryRuns(points, id) {
  const runs = [];
  let run = null;
  points.forEach(({ entries }, index) => {
    const value = entries[id];
    if (!value) return; // A comparison date may belong only to the other December.
    if (value.amount === null) { run = null; return; }
    if (!run) {
      run = [];
      runs.push(run);
    }
    run.push({ ...value, index });
  });
  return runs;
}

function Plot({ points, series, stacked, today, size, active }) {
  const { width, height } = size;
  if (!width || !height) return null;
  const box = chartLayout(width, height);
  const x = (i) => box.x + (box.right - box.x) * (points.length === 1 ? 0.5 : i / (points.length - 1));
  const maximum = points.reduce((max, p) => Math.max(max, ...Object.values(p.entries).map((v) => v.amount ?? 0)), 0);
  const step = Math.max(1, Math.ceil(maximum / 4));
  const y = (amount) => box.bottom - (box.bottom - box.y) * amount / (step * 4);
  const firstFuture = points.findIndex((p) => p.day > today);
  const boundary = firstFuture > 0 ? (x(firstFuture - 1) + x(firstFuture)) / 2 : box.x;
  const labels = Math.min(points.length, Math.max(2, Math.floor(width / 86)));
  const coords = (list) => list.map((p) => `${x(p.index)},${y(p.amount)}`).join(' ');
  const halfWidth = Math.min(10, (box.right - box.x) / (3 * points.length));

  return <svg className="holiday-chart" width={width} height={height} aria-hidden="true">
    {firstFuture !== -1 && <rect className="holiday-future-zone" x={boundary} y={box.y}
      width={box.right - boundary} height={box.bottom - box.y} />}
    {[0, 1, 2, 3, 4].map((tick) => <g key={tick}>
      <line x1={box.x} x2={box.right} y1={y(tick * step)} y2={y(tick * step)} className="holiday-gridline" />
      <text x={box.x - 9} y={y(tick * step)} textAnchor="end" dominantBaseline="middle">{formatNumber(tick * step)}</text>
    </g>)}
    {series.flatMap((line) => deliveryRuns(points, line.id).map((marks) => {
      const past = marks.filter((p) => p.day <= today);
      const upcoming = marks.filter((p) => p.day > today);
      const forecast = past.length && upcoming.length ? [past.at(-1), ...upcoming] : upcoming;
      const color = stacked ? totalColor : line.color;
      return <g key={`${line.id}-${marks[0].day}`}>
        {stacked && <StackedArea marks={marks} x={x} y={y} box={box} halfWidth={halfWidth} />}
        <g stroke={color} fill="none" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <polyline points={coords(past)} /><polyline points={coords(forecast)} strokeDasharray="5 5" />
          {marks.map((p) => <circle key={p.day} cx={x(p.index)} cy={y(p.amount)} r={active === p.index ? 4.5 : 2.5}
            fill={p.day > today ? 'white' : color} strokeWidth={1.6} />)}
        </g>
      </g>;
    }))}
    {firstFuture > 0 && <line className="holiday-boundary" x1={boundary} x2={boundary} y1={box.y} y2={box.bottom} />}
    {active !== null && <line className="holiday-cursor" x1={x(active)} x2={x(active)} y1={box.y} y2={box.bottom} />}
    {Array.from({ length: labels }, (_, i) => {
      const index = labels === 1 ? 0 : Math.round(i * (points.length - 1) / (labels - 1));
      return <text key={index} x={Math.max(22, Math.min(width - 22, x(index)))} y={box.bottom + 20} textAnchor="middle">
        {shortDay(points[index].day)}
      </text>;
    })}
  </svg>;
}

export function HolidayTrend({ series, comparison, measure, today }) {
  const points = useMemo(() => chartDates(series, comparison), [series, comparison]);
  const counted = measure === 'count';
  const stacked = counted && !comparison;
  const formatAmount = counted ? formatNumber : (amount) => quantityLabel(amount, 5);
  if (!points.length) return <p className="waste-empty" role="status">{copy.noDeliveries}</p>;
  if (!series.some((line) => line.values.some((p) => p.amount !== null))) {
    return <p className="waste-empty" role="status">{counted ? copy.noCount : copy.noUnit(copy.units[5])}</p>;
  }
  const future = points.some((p) => p.day > today);
  return <>
    <div className="waste-chart-legend holiday-chart-legend">
      {stacked ? <>
        <span><i className="holiday-unit-key" style={{ backgroundColor: unitColors.boxes }} />{copy.units[7]}</span>
        <span><i className="holiday-unit-key" style={{ backgroundColor: unitColors.pieces }} />{copy.units[6]}</span>
      </> : series.map((line) => <span key={line.id}><i style={{ borderColor: line.color }} />{line.label}</span>)}
      {future && <span><i className="holiday-zone-key" />{copy.future}{comparison && ' · 2026'}</span>}
    </div>
    <TrendFrame points={points} chartLabel={copy.chartLabel} tooltip={(point) => <>
      <strong>{comparison ? shortDay(point.day) : longDay(point.day)}</strong>
      {series.map((line) => {
        const entry = point.entries[line.id];
        const day = comparison ? `${line.id}-${point.day.slice(8)}` : point.day;
        const absent = line.covered?.has(day) ? copy.noDelivery : copy.missingDay;
        const noAmount = counted ? copy.noCount : copy.noQuantity;
        return <div key={line.id}>
          <span>{stacked ? orders.summaryTotal : line.label}<b>{!entry ? absent : entry.amount == null ? noAmount : formatAmount(entry.amount)}</b></span>
          {counted && entry?.amount != null && <small className="holiday-tip-units">
            {quantityLabel(entry.boxes, 7)} · {quantityLabel(entry.pieces, 6)}
          </small>}
          {entry?.pending > 0 && <span>{copy.awaiting}<b>{formatAmount(entry.pending)}</b></span>}
        </div>;
      })}
    </>}>
      {(size, active) => <Plot points={points} series={series} stacked={stacked} today={today} size={size} active={active} />}
    </TrendFrame>
  </>;
}

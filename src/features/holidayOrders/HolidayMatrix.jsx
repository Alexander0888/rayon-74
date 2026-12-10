import { Fragment, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { holidayOrders as copy, locale, orders } from '../../content/fr.js';
import { quantityLabel } from '../orders/ordersData.js';
import { longDay, shortDay } from '../waste/wasteFormat.js';
import { formatNumber, matrixDates, matrixRows } from './holidayData.js';

const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });

function DateHeading({ day, spansYears, highlighted, onHighlight, future }) {
  const label = longDay(day);
  const highlightLabel = copy.highlightDay(label);
  return <th scope="col" aria-label={label} className={future ? 'holiday-future-cell' : undefined}
    data-highlighted={highlighted || undefined}>
    <button type="button" className="holiday-date-toggle filter-control" aria-pressed={highlighted}
      aria-label={highlightLabel} title={highlightLabel} onClick={() => onHighlight(day)}>
      <time dateTime={day}><small>{weekday.format(new Date(`${day}T00:00:00Z`))}{spansYears && ` · ${day.slice(0, 4)}`}</small>{shortDay(day)}</time>
    </button>
  </th>;
}

function MatrixRow({ row, days, covered, today, showUnit, expanded, onToggle, highlightedDay }) {
  const family = row.kind === 'family';
  const label = family
    ? <button type="button" className="holiday-family" aria-expanded={expanded} onClick={onToggle}>
      <ChevronRight size={14} aria-hidden="true" />{row.name}</button>
    : row.name;
  return <tr className={row.kind ? `holiday-${row.kind}-row` : undefined}>
    <th scope="row" title={row.reference}>
      {label}{row.bio && <> <span className="orders-bio">{orders.bio}</span></>}
      {showUnit && <small className="holiday-row-unit">{copy.units[row.unit]}</small>}
    </th>
    <td>{row.pack}</td>
    {days.map((day) => {
      const value = covered.has(day) ? row.values.get(day) ?? 0 : null;
      const pending = row.pending.get(day);
      const classes = [day > today && 'holiday-future-cell', value === null && 'holiday-missing', value === 0 && 'holiday-zero'];
      return <td key={day} className={classes.filter(Boolean).join(' ')} data-highlighted={day === highlightedDay || undefined}>
        {pending > 0 ? <abbr title={`${copy.awaiting} · ${quantityLabel(pending, row.unit)}`}>{formatNumber(value)}</abbr>
          : value === null ? orders.unavailableValue : formatNumber(value)}
      </td>;
    })}
  </tr>;
}

export function HolidayMatrix({ report, products, range, unit, layout, search, today, highlightedDay, onHighlight }) {
  const [expanded, setExpanded] = useState(() => new Set());
  const days = useMemo(() => matrixDates(range, report.covered), [range, report]);
  const spansYears = range[0].slice(0, 4) !== range[1].slice(0, 4);
  const rows = useMemo(() => matrixRows(products, range, unit, layout, search), [products, range, unit, layout, search]);

  function toggle(key) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function renderRow(row) {
    const open = row.kind === 'category' || expanded.has(row.key) || (row.kind === 'family' && Boolean(search.trim()));
    return <Fragment key={row.key}>
      <MatrixRow row={row} days={days} covered={report.covered} today={today} showUnit={!unit}
        expanded={open} onToggle={() => toggle(row.key)} highlightedDay={highlightedDay} />
      {open && row.children?.map(renderRow)}
    </Fragment>;
  }

  if (!rows.length) return <p className="waste-empty" role="status">{search.trim() ? orders.noMatches : copy.noProducts}</p>;
  return <>
    <div className="holiday-grid-scroll" role="region" aria-label={copy.scrollTable} tabIndex={0}>
      <table aria-label={`${copy.detail} · ${copy.units[unit] ?? copy.allUnits}`}>
        <thead><tr>
          <th scope="col">{orders.product}</th>
          <th scope="col">{copy.perBox}</th>
          {days.map((day) => <DateHeading key={day} day={day} spansYears={spansYears} future={day > today}
            highlighted={day === highlightedDay} onHighlight={onHighlight} />)}
        </tr></thead>
        <tbody>{rows.map(renderRow)}</tbody>
      </table>
    </div>
    <p className="waste-note holiday-key">{copy.highlightHint} {copy.missingNote} {rows.some((row) => days.some((day) => row.pending.get(day) > 0)) && copy.pendingNote}</p>
  </>;
}

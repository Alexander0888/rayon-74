import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, RotateCcw, Search } from 'lucide-react';
import { useOutletContext } from 'react-router';
import { AppHeader } from '../../app/AppHeader.jsx';
import { SectionBreadcrumb } from '../../app/SectionBreadcrumb.jsx';
import { todayInZurich } from '../../app/calendar.js';
import { fr, holidayOrders as copy, orders, pageTitle, waste } from '../../content/fr.js';
import { supabase } from '../../services/supabase.js';
import { categoryKeys } from '../orders/ordersData.js';
import { CategoryFilter, PeriodFilter, WasteSelect } from '../waste/WasteControls.jsx';
import { HolidayTrend } from './HolidayTrend.jsx';
import { periodRange, validCustomRange } from '../waste/wasteData.js';
import { longDay, periodLabel, rangeLabel } from '../waste/wasteFormat.js';
import { dailyQuantities, decemberPeriods, includeUpcoming, quantityUnits, readHolidayReport, selectedProducts } from './holidayData.js';
import { HolidayMatrix } from './HolidayMatrix.jsx';
import '../waste/waste.css';
import './holidayOrders.css';

const title = fr.sections.holidayOrders.title;
const defaultCategories = () => new Set([orders.groups.fruits, orders.groups.vegetables]);
const layouts = Object.entries(copy.layouts).map(([id, name]) => ({ id, name }));
const tableUnits = [{ id: 0, name: copy.allUnits }, ...quantityUnits.map((id) => ({ id, name: copy.units[id] }))];
const chartMeasures = [{ id: 'count', name: copy.countedUnits }, { id: 'weight', name: copy.units[5] }];
const presets = [...decemberPeriods, 'lateDecember2025', 'custom'];
const dateLimits = { first: '0001-01-01', latest: '9999-12-31' };
const contains = (outer, inner) => outer && inner && outer[0] <= inner[0] && outer[1] >= inner[1];

function useReport(range, isDemo, snapshots, setSnapshots) {
  const [failed, setFailed] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [from, to] = range ?? [];
  const snapshot = snapshots.findLast((entry) => contains(entry.range, range));
  const ready = Boolean(snapshot);
  useEffect(() => {
    if (!from || !to || ready) return;
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error } = await supabase.rpc('get_holiday_orders', {
          p_from: from, p_to: to, p_demo: isDemo,
        }).abortSignal(controller.signal);
        if (error || !data) throw new Error(orders.periodLoadError);
        if (controller.signal.aborted) return;
        const entry = { range: [from, to], report: readHolidayReport(data), lastPlanned: data.last_planned };
        setSnapshots((previous) => [...previous.filter((item) => !contains(entry.range, item.range)).slice(-3), entry]);
      } catch {
        if (!controller.signal.aborted) setFailed({ from, to, attempt });
      }
    }
    void load();
    return () => controller.abort();
  }, [from, to, ready, attempt, isDemo, setSnapshots]);
  return {
    report: snapshot?.report,
    error: !ready && failed?.from === from && failed?.to === to && failed?.attempt === attempt,
    retry: () => setAttempt((n) => n + 1),
  };
}

function ReportContent({ source, isDemo, covered, children }) {
  if (source.error) return <div className="waste-empty" role="alert">
    <p>{orders.periodLoadError}</p><button type="button" className="button" onClick={source.retry}>{fr.retry}</button>
  </div>;
  if (!source.report) return <p className="waste-empty" role="status">{fr.loading}</p>;
  if (!covered) return <p className="waste-empty" role="status">{isDemo ? copy.noDemoHistory : copy.noHistory}</p>;
  return children;
}

const hasCoverage = (report, range) => range && report && [...report.covered].some((day) => day >= range[0] && day <= range[1]);

function HolidayDashboard({ isDemo }) {
  const today = todayInZurich();
  const [period, setPeriod] = useState(decemberPeriods[0]);
  const [custom, setCustom] = useState(() => periodRange(decemberPeriods[0]));
  const [selected, setSelected] = useState(defaultCategories);
  const [chartMeasure, setChartMeasure] = useState('count');
  const [tableUnit, setTableUnit] = useState(0);
  const [layout, setLayout] = useState('category');
  const [search, setSearch] = useState('');
  const [highlightedDay, setHighlightedDay] = useState(null);
  const [compare, setCompare] = useState(false);
  const [snapshots, setSnapshots] = useState([]);
  const comparison = compare && period !== 'custom';
  const lastPlanned = snapshots.at(-1)?.lastPlanned;
  const requested = useMemo(() => period === 'custom' && !validCustomRange(custom, dateLimits)
    ? null : periodRange(period, today, today, custom), [period, today, custom]);
  const range = useMemo(() => comparison ? requested : includeUpcoming(requested, today, lastPlanned),
    [comparison, requested, today, lastPlanned]);
  const selectedMonth = requested?.[0].slice(0, 7);
  const otherMonth = decemberPeriods.find((month) => month !== selectedMonth);
  const otherRange = useMemo(() => comparison ? requested.map((day) => otherMonth + day.slice(7)) : null,
    [comparison, requested, otherMonth]);
  const main = useReport(range, isDemo, snapshots, setSnapshots);
  const other = useReport(otherRange, isDemo, snapshots, setSnapshots);
  const products = useMemo(() => selectedProducts(main.report, selected), [main.report, selected]);
  const series = useMemo(() => {
    if (!range) return [];
    const id = comparison ? selectedMonth : period;
    const primary = { id, covered: main.report?.covered, label: periodLabel(id, today),
      color: selectedMonth === '2025-12' ? '#52699b' : '#23705a', values: dailyQuantities(products, range, chartMeasure) };
    if (!comparison) return [primary];
    const secondary = { id: otherMonth, covered: other.report?.covered, label: periodLabel(otherMonth, today),
      color: otherMonth === '2025-12' ? '#52699b' : '#23705a',
      values: dailyQuantities(selectedProducts(other.report, selected), otherRange, chartMeasure) };
    return [primary, secondary].sort((a, b) => a.id.localeCompare(b.id));
  }, [range, period, chartMeasure, today, main.report, products, comparison, selectedMonth, otherMonth, other.report, selected, otherRange]);
  const categories = [...categoryKeys];
  if (selected.has(orders.groups.unclassified) || [main.report, other.report].some((r) => r?.products.some((p) => p.category === 'unclassified'))) {
    categories.push('unclassified');
  }
  const mainCovered = hasCoverage(main.report, range);
  const extended = range && requested && range[1] > requested[1];
  const graphSource = comparison && (!other.report || other.error) ? other : main;

  function reset() {
    setPeriod(decemberPeriods[0]);
    setCustom(periodRange(decemberPeriods[0]));
    setSelected(defaultCategories());
    setChartMeasure('count');
    setTableUnit(0);
    setCompare(false);
    setSearch('');
    setHighlightedDay(null);
    setLayout('category');
  }

  return <>
    <section className="waste-panel" aria-labelledby="holiday-trend">
      <h2 id="holiday-trend">{copy.trend}</h2>
      <div className="waste-filters">
        <PeriodFilter history={dateLimits} today={today} period={period} onPeriod={(next) => {
          if (next === 'custom' && period !== 'custom') setCustom(requested);
          setPeriod(next);
        }} custom={custom} onCustom={setCustom} presets={presets} />
        <CategoryFilter available={categories.map((key) => ({ name: orders.groups[key] }))} selected={selected}
          onChange={setSelected} selectionLabel={selected.size > 0 && selected.size <= 2 ? [...selected].join(' + ') : undefined} />
        <WasteSelect label={copy.chartUnit} value={chartMeasure} onSelect={setChartMeasure} options={chartMeasures} caption />
        <button type="button" className="button filter-control" onClick={reset}>
          <RotateCcw size={15} aria-hidden="true" />{waste.reset}
        </button>
      </div>
      {period !== 'custom' && <label className="holiday-compare">
        <input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} />{copy.compare}
      </label>}
      {range && <p className="waste-note">{comparison
        ? decemberPeriods.map((month) => rangeLabel(month === selectedMonth ? range : otherRange)).join(' · ')
        : rangeLabel(range)}
        {extended && ` · ${copy.extended(longDay(range[1]))}`}</p>}
      {range && (selected.size === 0 ? <p className="waste-empty" role="status">{waste.noCategories}</p> :
        <ReportContent source={graphSource} isDemo={isDemo} covered={mainCovered || (comparison && hasCoverage(other.report, otherRange))}>
          <HolidayTrend series={series} comparison={comparison} measure={chartMeasure} today={today} />
          {series.some((line) => line.values.some((p) => p.day >= today)) && <p className="waste-note">{copy.upcomingNote}</p>}
        </ReportContent>)}
    </section>
    <section className="waste-panel" aria-labelledby="holiday-detail">
      <h2 id="holiday-detail">{copy.detail}</h2>
      <div className="waste-filters">
        <label className="waste-control waste-search"><span>{orders.search}</span><div>
          <Search size={15} aria-hidden="true" />
          <input type="search" className="filter-control" value={search} onChange={(event) => setSearch(event.target.value)}
            placeholder={orders.searchPlaceholder} />
        </div></label>
        <WasteSelect label={copy.unit} value={tableUnit} onSelect={setTableUnit} options={tableUnits} caption />
        <WasteSelect label={copy.grouping} value={layout} onSelect={setLayout} options={layouts} caption />
      </div>
      {range && <p className="waste-note holiday-date-caption"><CalendarDays size={15} aria-hidden="true" />
        {copy.calendarDates} · {rangeLabel(range)}</p>}
      {range && (selected.size === 0 ? <p className="waste-empty" role="status">{waste.noCategories}</p> :
        <ReportContent source={main} isDemo={isDemo} covered={mainCovered}>
          <HolidayMatrix key={`${layout}-${tableUnit}`} report={main.report} products={products} range={range}
            unit={tableUnit} layout={layout} search={search} today={today} highlightedDay={highlightedDay}
            onHighlight={(day) => setHighlightedDay((current) => current === day ? null : day)} />
        </ReportContent>)}
    </section>
  </>;
}

export default function HolidayOrdersPage() {
  const account = useOutletContext();
  useEffect(() => { document.title = pageTitle(title); }, []);
  return <>
    <AppHeader {...account} />
    <main className="page-width main waste-page holiday-page" id="main-content" tabIndex={-1}>
      <SectionBreadcrumb title={title} />
      <header className="page-heading waste-heading"><h1>{title}</h1></header>
      {account.signOutError && <p className="notice error" role="alert">{fr.connectionError}</p>}
      {supabase && (account.canReadReports || account.isDemo)
        ? <HolidayDashboard key={account.workspaceKey} isDemo={account.isDemo} />
        : <p className="waste-panel waste-status" role="status">{account.accessPending ? fr.loading : supabase ? orders.access : orders.unavailable}</p>}
    </main>
  </>;
}

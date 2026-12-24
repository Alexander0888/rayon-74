import { useEffect } from 'react';
import { Link, useOutletContext } from 'react-router';
import {
  ArrowRight, Bell, BookOpen, Box, Camera, ChartNoAxesColumn, ClipboardCheck,
  ClipboardList, Leaf, Map, MessageCircle, PackagePlus, ScanLine, ShoppingCart, Snowflake, Tag, Tags,
} from 'lucide-react';
import { AppHeader } from '../app/AppHeader.jsx';
import { decemberVisit, fr, pageTitle } from '../content/fr.js';

const sections = [
  { id: 'herbs', Icon: Leaf, to: '/herbs' },
  { id: 'waste', Icon: ChartNoAxesColumn, to: '/waste', report: true },
  { id: 'orders', Icon: ClipboardList, to: '/orders', report: true },
  { id: 'holidayOrders', Icon: Snowflake, to: '/holiday-orders', report: true },
  { id: 'visit', Icon: Map, to: '/visit/decembre', draft: true },
  { id: 'automaticOrders', Icon: ShoppingCart, ai: true },
  { id: 'chatbot', Icon: MessageCircle, ai: true },
  { id: 'promotionSigns', Icon: Tags },
  { id: 'catalog', Icon: BookOpen },
  { id: 'labels', Icon: ScanLine },
  { id: 'promotions', Icon: Tag },
  { id: 'assortmentAlerts', Icon: Bell },
  { id: 'oliveRestock', Icon: PackagePlus, ai: true },
  { id: 'missingLabels', Icon: Tag },
  { id: 'qualityClaims', Icon: Camera },
  { id: 'simulation', Icon: Box },
  { id: 'teamTasks', Icon: ClipboardCheck },
];

function CardSnow() {
  return (
    <span className="holiday-snow" aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => <i key={i} style={{
        left: `${(i * 37 + 3) % 100}%`, '--size': `${1.3 + (i % 4) * 0.6}px`,
        '--fall': `${6 + i % 7}s`, '--delay': `-${((i * 1.71) % (6 + i % 7)).toFixed(2)}s`,
        '--drift': `${(i % 5 - 2) * 7}px`, opacity: 0.35 + (i % 4) * 0.13,
      }} />)}
    </span>
  );
}

export default function HomePage() {
  const account = useOutletContext();
  useEffect(() => { document.title = pageTitle(); }, []);

  return (
    <>
      <AppHeader {...account} />
      <main className="page-width main home-page" id="main-content" tabIndex={-1}>
        <header className="page-heading home-heading">
          <h1>{fr.homeTitle}</h1>
          <p className="secondary">{fr.homeDescription}</p>
        </header>
        {account.signOutError && <p className="notice error" role="alert">{fr.connectionError}</p>}
        <ul className="section-grid" aria-label={fr.sectionsLabel}>
          {sections.map(({ id, Icon, to, ai, draft, report }) => {
            if (report && account.isMember && !account.canReadReports) return null;
            const { title, description } = fr.sections[id];
            const Card = to ? Link : 'article';
            const classes = ['section-card', to ? 'section-ready' : 'section-planned'];
            if (ai) classes.push('section-ai');
            if (draft) classes.push('section-draft');
            if (id === 'holidayOrders') classes.push('section-holiday');

            return (
              <li key={id} className={id === 'visit' ? 'section-visits' : undefined}>
                <Card className={classes.join(' ')} to={to}>
                  {id === 'holidayOrders' && <CardSnow />}
                  <Icon className="section-icon" size={24} strokeWidth={1.5} aria-hidden="true" />
                  {ai && <span className="section-ai-badge">{fr.aiBadge}</span>}
                  <h2>{title}</h2>
                  <p>{description}</p>
                  <span className="section-status">
                    {draft && <span className="section-draft-status">{fr.inDevelopment}</span>}
                    {to ? <span className="section-open">{fr.openSection}<ArrowRight size={17} aria-hidden="true" /></span> : fr.inDevelopment}
                  </span>
                </Card>
                {id === 'visit' && (
                  <Link className="visit-previous" to="/visit">
                    <ChartNoAxesColumn size={17} aria-hidden="true" />
                    {decemberVisit.previous}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}

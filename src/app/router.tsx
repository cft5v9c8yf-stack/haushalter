import { createBrowserRouter, createHashRouter, Navigate, Outlet, useLocation } from 'react-router';
import { useHousehold } from '../data/StoreContext';
import { Layout } from './Layout';
import { NotFound } from './NotFound';
import { SETUP_PATH } from './routes';
import { TodayPage } from '../features/today/TodayPage';
import { EntryPage } from '../features/entry/EntryPage';
import { WeekPage } from '../features/week/WeekPage';
import { PotsPage } from '../features/pots/PotsPage';
import { PotPage } from '../features/pots/PotPage';
import { PotNewPage } from '../features/pots/PotNewPage';
import { MonthPage } from '../features/month/MonthPage';
import { PlanPage } from '../features/month/PlanPage';
import { MorePage } from '../features/more/MorePage';
import { FixedCostsPage } from '../features/fixed/FixedCostsPage';
import { ReviewPage } from '../features/review/ReviewPage';
import { BalancePage } from '../features/more/BalancePage';
import { BackupPage } from '../features/more/BackupPage';
import { AboutPage } from '../features/more/AboutPage';
import { SetupPage } from '../features/setup/SetupPage';

const IS_DEMO = import.meta.env.MODE === 'demo';
/** The setup comes in stage 2; until then the gate stays open. */
const SETUP_READY = false;
if (IS_DEMO && !location.hash) location.hash = '#/';

/** Until the setup is done, every way leads to it. */
function SetupGate() {
  const h = useHousehold();
  const { pathname } = useLocation();
  if (SETUP_READY && !h.settings.setupDone && pathname !== SETUP_PATH) return <Navigate to={SETUP_PATH} replace />;
  return <Outlet />;
}

export const router = (IS_DEMO ? createHashRouter : createBrowserRouter)(
  [
    {
      element: <SetupGate />,
      children: [
        {
          path: '/',
          element: <Layout />,
          children: [
            { index: true, element: <TodayPage /> },
            { path: 'eintragen', element: <EntryPage /> },
            { path: 'eintrag/:id', element: <EntryPage /> },
            { path: 'woche', element: <WeekPage /> },
            { path: 'toepfe', element: <PotsPage /> },
            { path: 'toepfe/neu', element: <PotNewPage /> },
            { path: 'toepfe/:id', element: <PotPage /> },
            { path: 'monat', element: <MonthPage /> },
            { path: 'monat/planen', element: <PlanPage /> },
            { path: 'mehr', element: <MorePage /> },
            { path: 'mehr/feste-kosten', element: <FixedCostsPage /> },
            { path: 'mehr/rueckblick', element: <ReviewPage /> },
            { path: 'mehr/kontostand', element: <BalancePage /> },
            { path: 'mehr/sichern', element: <BackupPage /> },
            { path: 'mehr/ueber', element: <AboutPage /> },
            { path: '*', element: <NotFound /> },
          ],
        },
        // The setup of the first start: a screen of its own, without the bar.
        { path: SETUP_PATH, element: <SetupPage /> },
      ],
    },
  ],
  IS_DEMO ? undefined : { basename: import.meta.env.BASE_URL },
);

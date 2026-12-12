import { useState } from 'react';
import { Link } from 'react-router';
import { applyTheme, readTheme, type Theme } from '../../app/theme';
import { useHousehold } from '../../data/StoreContext';
import { activeAccounts, balances, fixedStatus, openMonth } from '../../domain/ledger';
import { formatEuro } from '../../domain/money';

import { Seg } from '../../ui/bits';
import { IconDisc, type IconName } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';

function Tile({ to, icon, title, line }: { to: string; icon: IconName; title: string; line: string }) {
  return (
    <li>
      <Link to={to} className="more-tile">
        <IconDisc name={icon} />
        <span className="more-tile-title">{title}</span>
        <span className="more-tile-line">{line}</span>
      </Link>
    </li>
  );
}

export function MorePage() {
  const h = useHousehold();
  const month = openMonth(h);
  const b = balances(h);
  const open = month ? fixedStatus(h, month).filter((s) => s.state === 'open').length : 0;
  const [theme, setTheme] = useState<Theme>(readTheme());
  return (
    <>
      <PageHead line="Haushalter – treu verwalten, was anvertraut ist" />
      <ul className="more-tiles">
        <Tile to="/mehr/feste-kosten" icon="list" title="Feste Kosten" line={open > 0 ? `${open} noch zu bestätigen` : 'Lastschriften und Jährliches'} />
        <Tile to="/mehr/rueckblick" icon="chart" title="Rückblick" line="Was die Töpfe gebraucht haben, was gegeben wurde" />
        <Tile to="/mehr/auswertungen" icon="tag" title="Auswertungen" line="Wie viel wofür ausgegeben wurde, nach Tags" />
        <Tile to="/toepfe" icon="pot" title="Töpfe und Ziele" line="Laufende Töpfe, Sparziele, Rücklage" />
        <Tile to="/mehr/kontostand" icon="wallet" title="Kontostand" line={`${activeAccounts(h).length > 1 ? 'Konten' : 'Konto'} ${formatEuro(b.account)} · bar ${formatEuro(b.cash)}`} />
        <Tile to="/mehr/sichern" icon="save" title="Sichern" line="Sicherung herunterladen, laden oder alles löschen" />
        <Tile to="/mehr/ueber" icon="info" title="Über Haushalter" line={`Version ${__APP_VERSION__} und was neu ist`} />
      </ul>

      <h2>Darstellung</h2>
      <Seg
        label="Darstellung"
        value={theme}
        options={[
          { value: 'system', label: 'Wie das Gerät' },
          { value: 'light', label: 'Hell' },
          { value: 'dark', label: 'Dunkel' },
        ]}
        onChange={(t) => {
          applyTheme(t);
          setTheme(t);
        }}
        full
      />

      <p className="more-foot">
        Alle Einträge bleiben auf diesem Gerät.
        <br />
        Haushalter {__APP_VERSION__}
      </p>
    </>
  );
}

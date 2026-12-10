import { Link } from 'react-router';
import { PageHead } from '../ui/PageHeader';

export function NotFound() {
  return (
    <>
      <PageHead title="Nicht gefunden" />
      <p>Diese Seite gibt es nicht.</p>
      <p>
        <Link to="/">Zu Heute</Link>
      </p>
    </>
  );
}

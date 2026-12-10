import { PageHead } from './PageHeader';

/** A page that comes in a later stage of the build. */
export function Later({ title, stage }: { title?: string; stage: number }) {
  return (
    <>
      <PageHead title={title} />
      <p className="hint">Diese Seite kommt in Etappe {stage}.</p>
    </>
  );
}

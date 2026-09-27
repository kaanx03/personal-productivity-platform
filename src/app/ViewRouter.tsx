import { PageHead } from '../components/ui/PageHead';
import { NAV, SETTINGS_NAV, type View } from './nav';

/** Subtitles the design actually has. Every other screen gets a bare title. */
const SUBS: Partial<Record<View, string>> = {
  calendar: 'Click a day to correct its record.',
};

/**
 * Phase 0 shell. Each view is a titled placeholder; the real screens land in Phase 2
 * (`src/features/*`) once the domain layer exists.
 */
export function ViewRouter({ view }: { view: View }) {
  const item = [...NAV, SETTINGS_NAV].find((n) => n.view === view) ?? NAV[0];

  return (
    <>
      <PageHead title={item.label} sub={SUBS[view]} />
      <div className="p-8 text-center bg-stone-surface border border-dashed border-stone-border rounded">
        <p className="text-body-md text-stone-muted">This screen arrives in Phase 2.</p>
      </div>
    </>
  );
}

import type { ReactNode } from 'react';

type PageHeadProps = {
  title: string;
  sub?: string;
  actions?: ReactNode;
};

export function PageHead({ title, sub, actions }: PageHeadProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-border pb-5">
      <div>
        <h1 className="text-headline-lg text-charcoal-ink">{title}</h1>
        {sub ? <p className="text-body-md text-stone-muted mt-1 max-w-2xl">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

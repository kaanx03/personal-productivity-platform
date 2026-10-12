import type { ReactNode } from 'react';

/**
 * One setting in a sheet: what it is, a line on what it does, and the control. Rows and
 * hairlines, no cards: Settings and each page's own settings sheet look the same.
 */
export function SettingRow({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <div className="py-6 first:pt-1 border-b border-hairline last:border-0">
      <h3 className="font-sans text-title-sm text-ink">{title}</h3>
      <p className="text-body-sm text-ink-3 mt-1.5">{body}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

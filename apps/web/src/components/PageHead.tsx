import type { ReactNode } from "react";

type Props = {
  title: ReactNode;
  // Counts next to the title.
  meta?: ReactNode;
  // Next to the title, e.g. the status badge.
  aside?: ReactNode;
  // At the end of the line, e.g. the filters.
  actions?: ReactNode;
  lead?: ReactNode;
};

// The head of every screen: its name, its counts, and its controls.
export function PageHead({ title, meta, aside, actions, lead }: Props) {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-heading text-3xl leading-tight">{title}</h1>
        {aside}
        {meta && <span className="text-xs text-muted-foreground tabular-nums">{meta}</span>}
        {actions && <div className="sm:ml-auto">{actions}</div>}
      </div>
      {lead && <p className="max-w-2xl text-sm text-muted-foreground">{lead}</p>}
    </header>
  );
}

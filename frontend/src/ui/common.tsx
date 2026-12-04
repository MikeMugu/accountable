import type { ReactNode } from "react";

import { money, shortMoney } from "../lib/format";

/** An amount with its currency. Short amounts show the full one in a tooltip. */
export function Money({
  value,
  short = false,
  className,
}: {
  value: number;
  short?: boolean;
  className?: string;
}) {
  return (
    <span className={`num ${className ?? ""}`} title={short ? money(value) : undefined}>
      {short ? shortMoney(value) : money(value)}
    </span>
  );
}

export function PageHeader({
  title,
  sub,
  actions,
  after,
}: {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  after?: ReactNode;
}) {
  return (
    <div className="title">
      <div>
        <div className="heading">
          <h1>{title}</h1>
          {after}
        </div>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {title ? <div className="e-title">{title}</div> : null}
      {children}
    </div>
  );
}

export function Loading({ what = "Loading" }: { what?: string }) {
  return (
    <div className="loading" role="status">
      {what}...
    </div>
  );
}

export function Empty() {
  return <span className="faint">-</span>;
}

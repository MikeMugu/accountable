import { Building2, DollarSign, Kanban, LayoutDashboard, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";

import { DealFormDialog } from "./features/deals/DealForm";
import { useApi } from "./api/hooks";
import type { ContactRow, DealRow, OrganizationRow } from "./api/types";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: Kanban },
  { to: "/deals", label: "Deals", icon: DollarSign },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/organizations", label: "Organizations", icon: Building2 },
];

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      <rect width="26" height="26" rx="8" style={{ fill: "var(--midnight)" }} />
      <path d="M7 18 13 7l6 11" fill="none" style={{ stroke: "var(--sea-green)" }} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The floating top bar and the page frame. */
export function AppShell() {
  const [adding, setAdding] = useState(false);
  return (
    <div className="wrap">
      <header className="topbar panel">
        <NavLink to="/" className="logo" aria-label="Accountable, go to the dashboard">
          <Logo />
          Accountable
        </NavLink>
        <nav aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}>
              <Icon size={16} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="right">
          <GlobalSearch />
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden />
            Add deal
          </button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <DealFormDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

type Hit = { kind: string; name: string; to: string };

/** Find any organization, contact or deal by name. */
function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const enabled = open && query.trim().length > 0;
  const orgs = useApi<OrganizationRow[]>("/organizations", enabled);
  const contacts = useApi<ContactRow[]>("/contacts", enabled);
  const deals = useApi<DealRow[]>("/deals", enabled);

  const hits = useMemo<Hit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const match = (name: string) => name.toLowerCase().includes(q);
    return [
      ...(deals.data ?? []).filter((d) => match(d.name)).map((d) => ({ kind: "Deal", name: d.name, to: `/deals/${d.id}` })),
      ...(contacts.data ?? []).filter((c) => match(c.name)).map((c) => ({ kind: "Contact", name: c.name, to: `/contacts/${c.id}` })),
      ...(orgs.data ?? []).filter((o) => match(o.name)).map((o) => ({ kind: "Organization", name: o.name, to: `/organizations/${o.id}` })),
    ].slice(0, 8);
  }, [query, deals.data, contacts.data, orgs.data]);

  function go(hit: Hit | undefined) {
    if (!hit) return;
    navigate(hit.to);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="search" style={{ minWidth: 220 }}>
      <Search size={16} aria-hidden />
      <input
        type="search"
        role="combobox"
        aria-expanded={enabled}
        aria-controls="global-search-results"
        aria-label="Search everything"
        placeholder="Search"
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setActive((i) => Math.min(i + 1, hits.length - 1));
          if (e.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
          if (e.key === "Enter") go(hits[active]);
          if (e.key === "Escape") setOpen(false);
        }}
      />
      {enabled ? (
        <div className="panel search-results" id="global-search-results" role="listbox">
          {hits.length === 0 ? (
            <div className="none">No matches</div>
          ) : (
            hits.map((hit, i) => (
              <a
                key={hit.to}
                href={hit.to}
                role="option"
                aria-selected={i === active}
                data-active={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(hit);
                }}
              >
                {hit.name}
                <span className="kind">{hit.kind}</span>
              </a>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

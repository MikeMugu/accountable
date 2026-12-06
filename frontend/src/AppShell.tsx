import {
  Building2,
  HandCoins,
  LayoutDashboard,
  Plus,
  SquareKanban,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet } from "react-router";

import { UserMenu } from "./features/auth/UserMenu";
import { DealFormDialog } from "./features/deals/DealForm";
import { GlobalSearch } from "./features/search/GlobalSearch";
import { Logo } from "./ui/Logo";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: SquareKanban },
  { to: "/deals", label: "Deals", icon: HandCoins },
  { to: "/contacts", label: "Contacts", icon: UsersRound },
  { to: "/organizations", label: "Organizations", icon: Building2 },
];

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
        <span className="divider" aria-hidden />
        <nav aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden />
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
          <UserMenu />
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <DealFormDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

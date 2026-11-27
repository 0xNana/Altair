import { useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CircleUserRound,
  LayoutDashboard,
  Menu,
  Palette,
  Plane,
  Swords,
  Trophy,
  X,
} from "lucide-react";

export const appRoutes = [
  { href: "/app", label: "Flight Deck", Icon: LayoutDashboard },
  { href: "/app/practice", label: "Practice", Icon: Plane },
  { href: "/app/weekly", label: "Weekly League", Icon: Trophy },
  { href: "/app/duel", label: "Duels", Icon: Swords },
  { href: "/app/shop", label: "Shop", Icon: Palette },
  { href: "/app/pilot", label: "Pilot Profile", Icon: CircleUserRound },
] as const;

export function AppShell({
  current,
  wallet,
  children,
}: {
  current: string;
  wallet?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <div className="app-shell">
      <aside
        className="app-sidebar"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open && toggle.current?.offsetWidth) {
            setOpen(false);
            toggle.current.focus();
          }
        }}
      >
        <div className="app-sidebar-brand">
          <a
            className="altair-brand"
            href="/app"
            aria-label="Altair Flight Deck"
          >
            <span aria-hidden="true" />
            ALTAIR
          </a>
          <button
            className="app-menu-toggle"
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls="app-sidebar-content"
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <X size={18} aria-hidden="true" />
            ) : (
              <Menu size={18} aria-hidden="true" />
            )}
            Menu
          </button>
        </div>
        <div
          className="app-sidebar-content"
          id="app-sidebar-content"
          data-open={open}
        >
          <nav aria-label="Game navigation">
            {appRoutes.map(({ href, label, Icon }) => (
              <a
                key={href}
                href={href}
                aria-current={current === href ? "page" : undefined}
              >
                <Icon size={19} aria-hidden="true" />
                {label}
              </a>
            ))}
          </nav>
          <div className="app-sidebar-footer">
            {wallet}
            <a className="app-overview" href="/">
              <ArrowLeft size={16} aria-hidden="true" />
              Game overview
            </a>
          </div>
        </div>
      </aside>
      <div className="app-content">{children}</div>
    </div>
  );
}

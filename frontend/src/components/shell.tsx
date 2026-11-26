"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  CircleHelp,
  FlaskConical,
  History,
  LayoutDashboard,
  Menu,
  QrCode,
  ScanLine,
  Settings,
  Store,
  UserRound,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { Brand } from "./brand";

const nav = [
  {
    group: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/generate", label: "Request money", icon: QrCode },
      { href: "/scan", label: "Scan & pay", icon: ScanLine },
      { href: "/transactions", label: "Transactions", icon: History },
    ],
  },
  {
    group: "Accounts",
    items: [
      { href: "/merchant", label: "Merchant", icon: Store },
      { href: "/customer", label: "Individuals", icon: UserRound },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const title =
    nav.flatMap((group) => group.items).find((item) => item.href === path)
      ?.label ?? "Payment";
  return (
    <div className="workspace">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside id="navigation" className={`sidebar ${menu ? "open" : ""}`}>
        <Brand />
        <nav aria-label="Workspace navigation">
          {nav.map((group) => (
            <div className="nav-group" key={group.group}>
              <p>{group.group}</p>
              {group.items.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenu(false)}
                  aria-current={path === href ? "page" : undefined}
                >
                  <Icon size={17} />
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link href="/#how-it-works">
            <CircleHelp size={17} /> How it works <ArrowUpRight size={14} />
          </Link>
          <div className="profile">
            <span>DP</span>
            <div>
              <strong>Demo workspace</strong>
              <small>Local environment</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <div className="crumb">
            <button
              className="mobile-menu"
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-expanded={menu}
              aria-controls="navigation"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <strong>{title}</strong>
          </div>
          <span className="demo">
            <FlaskConical size={14} />{" "}
            <span className="demo-detail">Demo Environment · </span>Simulated
            Payments
          </span>
        </header>
        <main id="main" tabIndex={-1} className="content">
          {children}
        </main>
      </div>
    </div>
  );
}

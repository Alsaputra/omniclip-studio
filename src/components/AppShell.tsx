import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Activity,
  Languages,
  LayoutDashboard,
  Menu,
  PlusSquare,
  Settings as SettingsIcon,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useConnection } from "../lib/connection";
import { LANGUAGES, useI18n } from "../lib/i18n";
import { ConnectDialog } from "./ConnectDialog";
import { cn, hostOf } from "../lib/utils";

function BrandMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 20V4h3l7 9V4h3v16h-3l-7-9v9H4Z" fill="currentColor" />
      <path d="M17.5 7h2v2h-2zM17.5 11h2v2h-2zM17.5 15h2v1.5h-2z" fill="currentColor" opacity=".6" />
    </svg>
  );
}

function ConnectionPill({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  const { status, baseUrl } = useConnection();
  const label =
    status === "online"
      ? hostOf(baseUrl)
      : status === "checking"
        ? t("connection.checking")
        : status === "not_ready"
          ? t("connection.notReady")
          : t("connection.offline");

  return (
    <button
      type="button"
      className={cn("conn-pill", `conn-${status}`)}
      onClick={onClick}
      title={baseUrl || t("connection.title")}
    >
      <span className="conn-dot" aria-hidden />
      <span className="conn-label">{label}</span>
    </button>
  );
}

function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const first = wrapRef.current?.querySelector<HTMLElement>("[role='menuitemradio']");
    first?.focus();
  }, [open]);

  function onMenuKey(event: React.KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("[role='menuitemradio']"),
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next =
        event.key === "ArrowDown"
          ? (index + 1 + items.length) % items.length
          : (index - 1 + items.length) % items.length;
      items[next]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  return (
    <div
      className="relative"
      ref={wrapRef}
      onBlur={(event) => {
        if (!wrapRef.current?.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-ghost btn-sm"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("nav.language")}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Languages size={15} aria-hidden />
        <span className="mono text-[11px]">
          {LANGUAGES.find((l) => l.value === lang)?.short}
        </span>
      </button>
      {open ? (
        <div
          className="panel absolute right-0 top-[calc(100%+6px)] z-50 w-40 p-1"
          role="menu"
          onKeyDown={onMenuKey}
        >
          {LANGUAGES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={lang === option.value}
              className={cn(
                "flex w-full items-center justify-between px-3 py-2 text-left text-[13px]",
                lang === option.value
                  ? "text-[var(--accent)]"
                  : "text-[var(--text-dim)] hover:text-[var(--text)]",
              )}
              onClick={() => {
                setLang(option.value);
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              {option.label}
              {lang === option.value ? <span aria-hidden>●</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const NAV = [
  { to: "/", labelKey: "nav.dashboard", icon: LayoutDashboard, end: true },
  { to: "/new", labelKey: "nav.newJob", icon: PlusSquare, end: false },
  { to: "/settings", labelKey: "nav.settings", icon: SettingsIcon, end: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [connectOpen, setConnectOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Pindahkan fokus ke konten saat rute berubah supaya pembaca layar
  // tidak tertinggal di tautan navigasi yang sama.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [sidebarOpen]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t("nav.skip")}
      </a>
      <div className="scanlines" aria-hidden />
      <div className="grid-glow" aria-hidden />
      <div className="app-shell">
        <aside className={cn("sidebar", sidebarOpen && "open")} aria-label={t("nav.workspace")}>
          <div className="sidebar-brand">
            <div className="brand-mark">
              <BrandMark />
            </div>
            <div className="brand-text">
              <div className="brand-name">
                Omni<em>Clip</em>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-only"
              onClick={() => setSidebarOpen(false)}
              aria-label={t("nav.closeMenu")}
            >
              <X size={16} />
            </button>
            <div className="brand-tag">{t("app.tagline")}</div>
          </div>

          <nav className="nav-group">
            <span className="nav-label">{t("nav.workspace")}</span>
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cn("sidebar-link", isActive && "active")}
                >
                  <Icon size={17} aria-hidden />
                  {t(item.labelKey)}
                </NavLink>
              );
            })}
          </nav>

          <div className="sidebar-foot">
            <div className="flex items-center justify-between px-1">
              <span className="mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
                {t("nav.language")}
              </span>
              <LanguageSwitch />
            </div>
            <div className="flex items-center justify-between px-1">
              <span className="mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
                {t("nav.system")}
              </span>
              <Activity size={14} className="text-[var(--accent)]" aria-hidden />
            </div>
            <ConnectionPill onClick={() => setConnectOpen(true)} />
          </div>
        </aside>

        <div className="main">
          <header className="topbar">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-only"
              onClick={() => setSidebarOpen(true)}
              aria-label={t("nav.menu")}
            >
              <Menu size={18} />
            </button>
            <div className="flex items-center gap-2 text-[13px] text-[var(--muted)]">
              <SlidersHorizontal size={14} aria-hidden />
              <span className="mono text-[11px] uppercase tracking-[0.18em]">
                {t("nav.workspace")}
              </span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <ConnectionPill onClick={() => setConnectOpen(true)} />
            </div>
          </header>
          <main className="page" ref={mainRef} tabIndex={-1} id="main-content">
            {children}
          </main>
        </div>
      </div>

      {sidebarOpen ? (
        <button
          type="button"
          className="scrim fixed inset-0 z-30 bg-black/60"
          aria-label={t("nav.closeMenu")}
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <ConnectDialog open={connectOpen} onClose={() => setConnectOpen(false)} />
    </>
  );
}

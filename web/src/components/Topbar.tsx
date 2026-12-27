import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  Bell,
  Home,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Sparkles,
  Sun,
  Target,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { THEME_LABELS, THEME_ORDER, cn } from "../lib/utils";
import type { ConnectionState, NavSection, ThemeId, User } from "../types";
import { Avatar, Button } from "./ui/primitives";

export interface TopbarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  connection: ConnectionState;
  user: User | null;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onEnableAlerts: () => Promise<void>;
  alertsStatus: { message: string; tone: "ok" | "error" | "muted" } | null;
  canSimulate: boolean;
  onSimulate: () => Promise<void>;
  onSearchClick: () => void;
  onOpenMatches?: () => void;
}

const TOP_NAV_ITEMS: readonly { id: NavSection; label: string }[] = [
  { id: "home", label: "Live" },
  { id: "feed", label: "Feed" },
  { id: "predict", label: "Predict" },
  { id: "ask", label: "Ask AI" },
  { id: "standings", label: "Standings" },
];

const MOBILE_NAV_ITEMS: readonly {
  id: NavSection;
  label: string;
  icon: typeof Home;
}[] = [
  { id: "home", label: "Live", icon: Home },
  { id: "feed", label: "Ball by ball", icon: Activity },
  { id: "predict", label: "Predict", icon: Target },
  { id: "ask", label: "Ask AI", icon: Sparkles },
  { id: "chat", label: "Fan chat", icon: MessageSquare },
  { id: "standings", label: "Standings", icon: Trophy },
];

const THEME_META: Record<ThemeId, { icon: typeof Sun; accent: string }> = {
  "obsidian-silver": { icon: Moon, accent: "text-ink" },
  "alabaster-silver": { icon: Sparkles, accent: "text-ink" },
  "sky-daylight": { icon: Sun, accent: "text-brand" },
};

const CONNECTION_META: Record<
  ConnectionState,
  {
    label: string;
    pulse: boolean;
    dot: string;
    ping: string;
  }
> = {
  live: {
    label: "Live",
    pulse: true,
    dot: "bg-success",
    ping: "bg-success/70",
  },
  reconnecting: {
    label: "Syncing",
    pulse: true,
    dot: "bg-extra",
    ping: "bg-extra/70",
  },
  offline: {
    label: "Offline",
    pulse: false,
    dot: "bg-wicket ring-1 ring-line-strong",
    ping: "",
  },
  connecting: {
    label: "Joining",
    pulse: false,
    dot: "bg-ink-dim",
    ping: "",
  },
};

export function Topbar({
  activeSection,
  onSelectSection,
  connection,
  user,
  theme,
  onThemeChange,
  onOpenAuth,
  onLogout,
  onEnableAlerts,
  alertsStatus,
  canSimulate,
  onSimulate,
  onSearchClick,
  onOpenMatches,
}: TopbarProps) {
  const reducedMotion = useReducedMotion();
  const [simulating, setSimulating] = useState(false);
  const [enablingAlerts, setEnablingAlerts] = useState(false);
  const [alertSeq, setAlertSeq] = useState(0);
  const [dismissedSeq, setDismissedSeq] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const alertsContainerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  const alertKey = alertsStatus
    ? `${alertsStatus.tone}:${alertsStatus.message}`
    : null;
  const [trackedAlertKey, setTrackedAlertKey] = useState<string | null>(
    alertKey,
  );
  if (alertKey !== trackedAlertKey) {
    setTrackedAlertKey(alertKey);
    if (alertKey !== null) {
      setAlertSeq((n) => n + 1);
    }
  }

  const conn = CONNECTION_META[connection];
  const currentTheme = THEME_META[theme];
  const ThemeIcon = currentTheme.icon;

  const currentIdx = THEME_ORDER.indexOf(theme);
  const nextTheme =
    THEME_ORDER[(currentIdx + 1) % THEME_ORDER.length] ?? "obsidian-silver";

  const showPopover = alertsStatus !== null && dismissedSeq !== alertSeq;

  useEffect(() => {
    if (!showPopover && !mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (showPopover) setDismissedSeq(alertSeq);
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        showPopover &&
        alertsContainerRef.current &&
        !alertsContainerRef.current.contains(target)
      ) {
        setDismissedSeq(alertSeq);
      }
      if (
        mobileMenuOpen &&
        headerRef.current &&
        !headerRef.current.contains(target)
      ) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [showPopover, mobileMenuOpen, alertSeq]);

  const handleMobileSelect = (section: NavSection) => {
    setMobileMenuOpen(false);
    onSelectSection(section);
  };

  const handleCycleTheme = () => {
    onThemeChange(nextTheme);
  };

  const handleSimulate = async () => {
    if (simulating) return;
    setSimulating(true);
    try {
      await onSimulate();
    } finally {
      setSimulating(false);
    }
  };

  const handleEnableAlerts = async () => {
    if (enablingAlerts) return;
    setEnablingAlerts(true);
    setDismissedSeq(null);
    try {
      await onEnableAlerts();
    } finally {
      setEnablingAlerts(false);
    }
  };

  return (
    <header ref={headerRef} className="sticky top-0 z-40">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-canvas/60 via-canvas/20 to-transparent"
      />

      <div className="relative mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3.5 lg:px-7">
        {/* Left: minimal brand mark + tracked wordmark + subtle live pulse dot */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => (onOpenMatches ? onOpenMatches() : onSelectSection("home"))}
            aria-label="Krikbuzz Live home — browse all matches"
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full py-0.5 pr-1 text-left transition-opacity hover:opacity-85 sm:gap-2.5",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            )}
          >
            <img
              src="/icon.svg"
              alt=""
              width={28}
              height={28}
              className="h-6 w-6 shrink-0 rounded-full ring-1 ring-line-strong sm:h-7 sm:w-7"
            />
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink select-none sm:text-[13px] sm:tracking-[0.24em]">
              Krikbuzz
            </span>
          </button>

          <span
            role="status"
            aria-label={`Connection status: ${conn.label}`}
            title={conn.label}
            className="relative flex h-2 w-2 shrink-0 items-center justify-center"
          >
            {conn.pulse && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inline-flex h-full w-full animate-ping rounded-full motion-reduce:animate-none",
                  conn.ping,
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "relative inline-flex h-2 w-2 rounded-full",
                conn.dot,
              )}
            />
          </span>
        </div>

        {/* Center: floating smoked-glass pill nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 rounded-full border border-line bg-surface/55 p-1 shadow-card backdrop-blur-xl lg:flex"
        >
          {TOP_NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectSection(item.id)}
                className={cn(
                  "relative inline-flex h-8 shrink-0 items-center justify-center rounded-full px-4 text-[12px] font-medium tracking-tight transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  active ? "text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="topbar-nav-pill"
                    aria-hidden="true"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-full border border-line-strong bg-surface-strong/90 shadow-card"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: discrete floating glass pills */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Search pill trigger */}
          <button
            type="button"
            onClick={onSearchClick}
            aria-label="Search match stats"
            className={cn(
              "hidden h-9 w-44 shrink-0 items-center justify-between gap-2 rounded-full border border-line bg-surface/55 pl-3.5 pr-2 text-xs text-ink-dim shadow-card backdrop-blur-xl transition-colors xl:flex 2xl:w-52",
              "hover:border-line-strong hover:bg-surface-strong/75 hover:text-ink-muted",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            )}
          >
            <span className="flex min-w-0 items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Search stats…</span>
            </span>
            <kbd className="inline-flex shrink-0 items-center rounded-full border border-line bg-surface-inset/75 px-1.5 py-0.5 font-sans text-[10px] font-medium tracking-wider text-ink-dim">
              ⌘K
            </kbd>
          </button>

          {/* Optional back to match selector */}
          {onOpenMatches && (
            <button
              type="button"
              onClick={onOpenMatches}
              aria-label="Browse all matches"
              title="All matches"
              className={cn(
                "hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface/55 px-3 text-xs font-medium text-ink-muted shadow-card backdrop-blur-xl transition-colors md:inline-flex",
                "hover:border-line-strong hover:bg-surface-strong/80 hover:text-ink",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Matches</span>
            </button>
          )}

          {/* Theme cycler */}
          <button
            type="button"
            onClick={handleCycleTheme}
            aria-label={`Theme: ${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[nextTheme]}`}
            title={`Theme: ${THEME_LABELS[theme]} — switch to ${THEME_LABELS[nextTheme]}`}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface/55 text-xs font-medium text-ink-muted shadow-card backdrop-blur-xl transition-colors sm:h-9 sm:w-9",
              "hover:border-line-strong hover:bg-surface-strong/80 hover:text-ink",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              "2xl:w-auto 2xl:px-3",
            )}
          >
            <ThemeIcon
              className={cn("h-3.5 w-3.5 shrink-0", currentTheme.accent)}
              aria-hidden="true"
            />
            <span className="hidden 2xl:inline">{THEME_LABELS[theme]}</span>
          </button>

          {/* Optional admin simulate ball */}
          {canSimulate && (
            <button
              type="button"
              onClick={() => void handleSimulate()}
              disabled={simulating}
              aria-label="Bowl next delivery"
              title="Simulate next delivery"
              className={cn(
                "inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-focus/35 bg-focus-soft text-xs font-semibold text-focus-text shadow-card backdrop-blur-xl transition-colors sm:h-9 sm:w-auto sm:px-3",
                "hover:border-focus/65 hover:bg-focus/20 disabled:opacity-60",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              )}
            >
              {simulating ? (
                <Loader2
                  className="h-3.5 w-3.5 shrink-0 animate-spin text-focus-text motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Zap
                  className="h-3.5 w-3.5 shrink-0 text-focus-text"
                  aria-hidden="true"
                />
              )}
              <span className="hidden sm:inline">
                {simulating ? "Bowling…" : "Bowl"}
              </span>
            </button>
          )}

          {/* Alerts bell + dismissible popover */}
          <div ref={alertsContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => void handleEnableAlerts()}
              disabled={enablingAlerts}
              aria-label="Enable wicket alerts"
              aria-expanded={showPopover}
              title="Enable wicket push alerts"
              className={cn(
                "relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface/55 text-ink-muted shadow-card backdrop-blur-xl transition-colors sm:h-9 sm:w-9",
                "hover:border-line-strong hover:bg-surface-strong/80 hover:text-ink disabled:opacity-60",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                alertsStatus?.tone === "ok" && "border-success/45 text-success",
                alertsStatus?.tone === "error" &&
                  "border-line-strong text-ink",
              )}
            >
              {enablingAlerts ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {alertsStatus && !enablingAlerts && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full",
                    alertsStatus.tone === "ok"
                      ? "bg-success"
                      : alertsStatus.tone === "error"
                        ? "bg-wicket ring-1 ring-line-strong"
                        : "bg-ink-dim",
                  )}
                />
              )}
            </button>

            <AnimatePresence>
              {showPopover && alertsStatus && (
                <motion.div
                  role="status"
                  aria-live="polite"
                  initial={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -6, scale: 0.96 }
                  }
                  animate={
                    reducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  exit={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -4, scale: 0.96 }
                  }
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  className={cn(
                    "absolute right-0 top-[calc(100%+0.625rem)] z-50 flex w-56 max-w-[calc(100vw-2rem)] items-start gap-2 rounded-2xl border bg-surface-strong/95 p-2.5 text-xs shadow-card backdrop-blur-xl sm:w-60",
                    alertsStatus.tone === "ok"
                      ? "border-success/40 text-ink"
                      : alertsStatus.tone === "error"
                        ? "border-line-strong text-ink"
                        : "border-line text-ink-muted",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1 h-2 w-2 shrink-0 rounded-full",
                      alertsStatus.tone === "ok"
                        ? "bg-success"
                        : alertsStatus.tone === "error"
                          ? "bg-wicket ring-1 ring-line-strong"
                          : "bg-ink-dim",
                    )}
                  />
                  <span className="min-w-0 flex-1 leading-snug">
                    {alertsStatus.message}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDismissedSeq(alertSeq)}
                    aria-label="Dismiss alerts status"
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-ink-dim transition-colors hover:bg-surface-inset hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Compact user pill */}
          {user ? (
            <div className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface/55 py-1 pl-1 pr-1.5 shadow-card backdrop-blur-xl sm:gap-1.5 sm:pl-1.5">
              <Avatar name={user.name} size="xs" />
              <span className="hidden max-w-20 truncate text-xs font-medium text-ink 2xl:inline">
                {user.name}
              </span>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                title="Log out"
                className={cn(
                  "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors",
                  "hover:bg-wicket-soft hover:text-ink",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                )}
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Button
              variant="complement"
              size="sm"
              shape="pill"
              onClick={onOpenAuth}
              className="h-8 px-3 text-[12px] sm:h-9 sm:px-4"
            >
              Sign in
            </Button>
          )}

          {/* Mobile collapsed nav toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface/55 text-ink shadow-card backdrop-blur-xl transition-colors sm:h-9 sm:w-9 lg:hidden",
              "hover:border-line-strong hover:bg-surface-strong/80",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              mobileMenuOpen && "border-line-strong bg-surface-strong/90",
            )}
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible mobile navigation bar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -10, scale: 0.98 }
            }
            animate={
              reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -8, scale: 0.98 }
            }
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="mx-3 mb-2 overflow-hidden rounded-3xl border border-line-strong bg-surface-strong/92 p-2 shadow-card backdrop-blur-2xl sm:mx-5 lg:hidden"
          >
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {MOBILE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleMobileSelect(item.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                      active
                        ? "border-line-strong bg-brand-soft text-ink"
                        : "border-transparent bg-surface-inset/50 text-ink-muted hover:border-line hover:text-ink",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-focus-text" : "text-ink-dim",
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            {onOpenMatches && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenMatches();
                }}
                className={cn(
                  "mt-2 flex w-full items-center gap-2 rounded-2xl border border-line-strong bg-brand-soft px-3 py-2.5 text-xs font-semibold text-ink transition-colors",
                  "hover:bg-surface-strong",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-focus-text" aria-hidden="true" />
                <span>Switch / Browse all matches</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSearchClick();
              }}
              className={cn(
                "mt-2 flex w-full items-center gap-2 rounded-2xl border border-line bg-surface-inset/75 px-3 py-2.5 text-xs text-ink-dim transition-colors",
                "hover:border-line-strong hover:text-ink-muted",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              )}
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Search match stats…</span>
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

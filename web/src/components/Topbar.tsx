import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bell,
  Loader2,
  LogOut,
  Moon,
  Sparkles,
  Sun,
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
}

const TOP_NAV_ITEMS: readonly { id: NavSection; label: string }[] = [
  { id: "home", label: "Live" },
  { id: "feed", label: "Feed" },
  { id: "predict", label: "Predict" },
  { id: "ask", label: "Ask AI" },
  { id: "standings", label: "Standings" },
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
    pill: string;
    text: string;
  }
> = {
  live: {
    label: "Live",
    pulse: true,
    dot: "bg-success",
    ping: "bg-success/75",
    pill: "border-success/35 bg-success/10",
    text: "text-success",
  },
  reconnecting: {
    label: "Syncing",
    pulse: true,
    dot: "bg-extra",
    ping: "bg-extra/75",
    pill: "border-extra/35 bg-extra-soft",
    text: "text-extra",
  },
  offline: {
    label: "Offline",
    pulse: false,
    dot: "bg-wicket",
    ping: "",
    pill: "border-wicket/35 bg-wicket-soft",
    text: "text-wicket",
  },
  connecting: {
    label: "Joining",
    pulse: false,
    dot: "bg-ink-dim",
    ping: "",
    pill: "border-line bg-surface-inset",
    text: "text-ink-muted",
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
}: TopbarProps) {
  const reducedMotion = useReducedMotion();
  const [simulating, setSimulating] = useState(false);
  const [enablingAlerts, setEnablingAlerts] = useState(false);
  const [alertSeq, setAlertSeq] = useState(0);
  const [dismissedSeq, setDismissedSeq] = useState<number | null>(null);
  const alertsContainerRef = useRef<HTMLDivElement>(null);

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
    if (!showPopover) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDismissedSeq(alertSeq);
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (
        alertsContainerRef.current &&
        !alertsContainerRef.current.contains(event.target as Node)
      ) {
        setDismissedSeq(alertSeq);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [showPopover, alertSeq]);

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
    <header className="sticky top-0 z-40 px-2.5 pt-2.5 sm:px-4 sm:pt-3 lg:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-canvas/85 via-canvas/40 to-transparent"
      />

      <div className="relative mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 rounded-full border border-line bg-surface/85 px-2.5 py-1.5 shadow-card backdrop-blur-xl sm:px-3.5 sm:py-2 lg:rounded-none lg:border-0 lg:bg-transparent lg:px-1 lg:py-0.5 lg:shadow-none lg:backdrop-blur-none">
        {/* Left: brand + live dot pill */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => onSelectSection("home")}
            aria-label="Krikbuzz Live home"
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full py-0.5 pr-1 text-left transition-opacity hover:opacity-90",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            )}
          >
            <img
              src="/icon.svg"
              alt=""
              width={28}
              height={28}
              className="h-6 w-6 shrink-0 rounded-lg ring-1 ring-line-strong sm:h-7 sm:w-7"
            />
            <span className="text-[12px] font-black uppercase tracking-[0.14em] text-ink select-none sm:text-[13px] sm:tracking-[0.22em]">
              Krikbuzz
            </span>
          </button>

          <span
            role="status"
            aria-label={`Connection status: ${conn.label}`}
            title={conn.label}
            className={cn(
              "inline-flex h-6 shrink-0 items-center justify-center gap-1.5 rounded-full border px-1.5 text-[10px] font-bold uppercase tracking-[0.12em] backdrop-blur-xl sm:px-2.5",
              conn.pill,
              conn.text,
            )}
          >
            <span className="relative flex h-2 w-2 shrink-0">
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
            <span className="hidden sm:inline">{conn.label}</span>
          </span>
        </div>

        {/* Center: floating smoked-glass pill nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 rounded-full border border-line bg-surface/85 p-1 shadow-card backdrop-blur-xl lg:flex"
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
                  "relative inline-flex h-8 shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-semibold tracking-tight transition-colors",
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
                    className="absolute inset-0 rounded-full border border-line-strong bg-surface-strong shadow-card"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: compact utility controls */}
        <div className="flex shrink-0 items-center gap-1 rounded-full lg:border lg:border-line lg:bg-surface/85 lg:p-1 lg:shadow-card lg:backdrop-blur-xl sm:gap-1.5">
          {/* Theme cycler */}
          <button
            type="button"
            onClick={handleCycleTheme}
            aria-label={`Theme: ${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[nextTheme]}`}
            title={`Theme: ${THEME_LABELS[theme]} — switch to ${THEME_LABELS[nextTheme]}`}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface-inset/80 text-xs font-semibold text-ink-muted transition-colors",
              "hover:border-line-strong hover:bg-surface-strong hover:text-ink",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              "xl:w-auto xl:px-2.5",
            )}
          >
            <ThemeIcon
              className={cn("h-3.5 w-3.5 shrink-0", currentTheme.accent)}
              aria-hidden="true"
            />
            <span className="hidden xl:inline">{THEME_LABELS[theme]}</span>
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
                "inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-focus/40 bg-focus-soft text-xs font-semibold text-focus-text transition-colors",
                "hover:border-focus/75 hover:bg-focus/25 disabled:opacity-60",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                "sm:w-auto sm:px-2.5",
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

          {/* Alerts bell + popover */}
          <div ref={alertsContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => void handleEnableAlerts()}
              disabled={enablingAlerts}
              aria-label="Enable wicket alerts"
              title="Enable wicket push alerts"
              className={cn(
                "relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-inset/80 text-ink-muted transition-colors",
                "hover:border-line-strong hover:bg-surface-strong hover:text-ink disabled:opacity-60",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                alertsStatus?.tone === "ok" && "border-success/40 text-success",
                alertsStatus?.tone === "error" && "border-wicket/40 text-wicket",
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
                        ? "bg-wicket"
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
                        ? "border-wicket/45 text-ink"
                        : "border-line-strong text-ink-muted",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1 h-2 w-2 shrink-0 rounded-full",
                      alertsStatus.tone === "ok"
                        ? "bg-success"
                        : alertsStatus.tone === "error"
                          ? "bg-wicket"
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

          {/* Auth pill */}
          {user ? (
            <div className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface-inset/90 py-0.5 pl-0.5 pr-1 sm:gap-1.5 sm:pl-1 sm:pr-1">
              <Avatar name={user.name} size="xs" />
              <span className="hidden max-w-24 truncate text-xs font-semibold text-ink xl:inline">
                {user.name}
              </span>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                title="Log out"
                className={cn(
                  "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors",
                  "hover:bg-wicket-soft hover:text-wicket",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                )}
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Button
              variant="primary"
              size="sm"
              shape="pill"
              onClick={onOpenAuth}
              className="px-3 sm:px-3.5"
            >
              Sign in
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

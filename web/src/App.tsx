import { MotionConfig, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Home,
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NavSection, ThemeId, User } from "./types";
import {
  ApiError,
  api,
  clearSession,
  getToken,
  loadStoredUser,
  saveSession,
} from "./lib/api";
import { MATCH_ID, THEME_ORDER, cn } from "./lib/utils";
import { useMatchLive } from "./hooks/useMatchLive";
import { AskCard } from "./components/AskCard";
import { AuthDialog } from "./components/AuthDialog";
import { BallFeed } from "./components/BallFeed";
import { ChatCard } from "./components/ChatCard";
import { EventFlash } from "./components/EventFlash";
import { LeaderboardCard } from "./components/LeaderboardCard";
import { MatchValueCard } from "./components/MatchValueCard";
import { MomentumChart } from "./components/MomentumChart";
import { PredictCard } from "./components/PredictCard";
import { QuickActionsCard } from "./components/QuickActionsCard";
import { ScoreHero } from "./components/ScoreHero";
import { Sidebar } from "./components/Sidebar";
import { SummaryBanner } from "./components/SummaryBanner";
import { Topbar } from "./components/Topbar";
import { Badge, BallChip, Card, SectionHeader } from "./components/ui/primitives";

const THEME_STORAGE_KEY = "krikbuzz-theme";
const VALID_THEMES: ReadonlySet<ThemeId> = new Set<ThemeId>(THEME_ORDER);
const DEFAULT_THEME: ThemeId = "obsidian-silver";
const SW_READY_TIMEOUT_MS = 5000;

function readInitialTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && VALID_THEMES.has(saved as ThemeId)) {
      return saved as ThemeId;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return DEFAULT_THEME;
}

const MOBILE_TABS: {
  id: NavSection;
  label: string;
  icon: typeof Home;
}[] = [
  { id: "home", label: "Live", icon: Home },
  { id: "feed", label: "Feed", icon: Activity },
  { id: "predict", label: "Predict", icon: Target },
  { id: "ask", label: "Ask", icon: Sparkles },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "standings", label: "Ranks", icon: Trophy },
];

export function App() {
  const [theme, setTheme] = useState<ThemeId>(readInitialTheme);
  const [section, setSection] = useState<NavSection>("home");
  const [user, setUser] = useState<User | null>(() => loadStoredUser());
  const [authOpen, setAuthOpen] = useState(false);
  const [alertsStatus, setAlertsStatus] = useState<{
    tone: "ok" | "error" | "muted";
    message: string;
  } | null>(null);
  const alertsPendingRef = useRef(false);
  const simPendingRef = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const canvasColor = getComputedStyle(document.documentElement)
        .getPropertyValue("--t-canvas")
        .trim();
      if (canvasColor) meta.setAttribute("content", canvasColor);
    }
  }, [theme]);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch((error: unknown) => {
      console.error("service worker:", error);
    });
  }, []);

  const handleOpenAuth = useCallback(() => {
    setAuthOpen(true);
  }, []);

  const handleLogout = useCallback(() => {
    clearSession();
    setUser(null);
    setAlertsStatus(null);
  }, []);

  const handleUnauthorized = useCallback(() => {
    if (getToken()) handleLogout();
    setAuthOpen(true);
  }, [handleLogout]);

  const live = useMatchLive({
    onUnauthorized: handleLogout,
    userId: user?.id ?? null,
  });

  const { nextOver, refreshMine } = live;

  const handleAuthenticated = useCallback((token: string, nextUser: User) => {
    saveSession(token, nextUser);
    setUser(nextUser);
    setAuthOpen(false);
  }, []);

  const handleSelectSection = useCallback((next: NavSection) => {
    setSection(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleLockPrediction = useCallback(
    async (bucket: string): Promise<string> => {
      if (!nextOver) throw new Error("Predictions are closed");
      await api(
        `/matches/${MATCH_ID}/predictions`,
        { innings: nextOver.innings, over: nextOver.over, bucket },
        handleUnauthorized,
      );
      void refreshMine();
      return `Locked ${bucket} for over ${nextOver.over}`;
    },
    [handleUnauthorized, nextOver, refreshMine],
  );

  const handleEnableAlerts = useCallback(async () => {
    if (alertsPendingRef.current) return;
    if (!user || !getToken()) {
      setAlertsStatus({
        tone: "error",
        message: "Sign in to enable wicket alerts.",
      });
      handleOpenAuth();
      return;
    }

    alertsPendingRef.current = true;
    setAlertsStatus({ tone: "muted", message: "Enabling alerts…" });
    let timerId: number | undefined;

    try {
      if (!("serviceWorker" in navigator) || !navigator.serviceWorker) {
        throw new Error("Push alerts need HTTPS or localhost");
      }
      if (!("PushManager" in window) || !("Notification" in window)) {
        throw new Error("Push notifications are not supported in this browser");
      }
      if (Notification.permission === "denied") {
        throw new Error("Notifications are blocked in browser settings");
      }
      const { key } = await api<{ key: string | null }>("/push/key");
      if (!key) {
        throw new Error("Wicket alerts are not configured on this server");
      }
      const readyPromise = navigator.serviceWorker.ready;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timerId = window.setTimeout(
          () => reject(new Error("Service worker timed out — reload and retry")),
          SW_READY_TIMEOUT_MS,
        );
      });
      const registration = await Promise.race([readyPromise, timeoutPromise]);
      if (!registration.pushManager) {
        throw new Error("Push manager is unavailable in this browser");
      }
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      await api("/push/subscribe", subscription.toJSON(), handleUnauthorized);
      setAlertsStatus({ tone: "ok", message: "Wicket alerts enabled" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAlertsStatus({
          tone: "error",
          message: "Session expired — please sign in again.",
        });
      } else {
        setAlertsStatus({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Could not enable wicket alerts.",
        });
      }
    } finally {
      if (timerId !== undefined) window.clearTimeout(timerId);
      alertsPendingRef.current = false;
    }
  }, [handleOpenAuth, handleUnauthorized, user]);

  const handleSimulate = useCallback(async () => {
    if (user?.role !== "admin" || simPendingRef.current) return;
    simPendingRef.current = true;
    try {
      await api(`/matches/${MATCH_ID}/simulate`, {}, handleUnauthorized);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        setAlertsStatus({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Could not simulate next ball.",
        });
      }
    } finally {
      simPendingRef.current = false;
    }
  }, [handleUnauthorized, user?.role]);

  const overRuns = live.overBalls.reduce((sum, b) => sum + b.runs, 0);
  const lastBallKind = live.momentum.at(-1)?.kind;
  const legalInOver = live.overBalls.filter((b) => b.legal).length;
  const emptySlots = Math.max(0, 6 - legalInOver);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-ink">
        <EventFlash flash={live.flash} />

        <Topbar
          activeSection={section}
          onSelectSection={handleSelectSection}
          connection={live.connection}
          user={user}
          theme={theme}
          onThemeChange={setTheme}
          onOpenAuth={handleOpenAuth}
          onLogout={handleLogout}
          onEnableAlerts={handleEnableAlerts}
          alertsStatus={alertsStatus}
          canSimulate={user?.role === "admin"}
          onSimulate={handleSimulate}
        />

        <div className="mx-auto flex w-full max-w-[1440px] items-start gap-5 px-3 pb-14 pt-3 sm:px-5 lg:px-6">
          <Sidebar
            activeSection={section}
            onSelectSection={handleSelectSection}
            score={live.score}
            connection={live.connection}
          />

          <main className="flex min-w-0 flex-1 flex-col gap-5">
            {/* Compact mobile navigation rail */}
            <nav
              aria-label="Match sections"
              className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface/85 p-1 shadow-card backdrop-blur-xl thin-scroll lg:hidden"
            >
              {MOBILE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = section === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectSection(tab.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
                      active ? "text-ink" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="mobile-section-pill"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-xl border border-brand/35 bg-brand-soft"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {section === "home" && (
              <>
                {/* Top cockpit: 3D Editorial Hero + Right Value/Chart & Oracle */}
                <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-[minmax(0,1.7fr)_320px]">
                  <ScoreHero
                    loading={live.loadingMatch}
                    score={live.score}
                    theme={theme}
                    flash={live.flash}
                    lastBallKind={lastBallKind}
                    onPredictClick={() => handleSelectSection("predict")}
                    onAskClick={() => handleSelectSection("ask")}
                  />
                  <MatchValueCard
                    score={live.score}
                    overRuns={overRuns}
                    momentum={live.momentum}
                    onAskClick={() => handleSelectSection("ask")}
                  />
                </div>

                <SummaryBanner summary={live.summary} />

                {/* Bottom 3-column bento row */}
                <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.05fr)_320px]">
                  <BallFeed
                    feed={live.feed}
                    compact
                    onSeeAll={() => handleSelectSection("feed")}
                  />

                  <Card className="flex flex-col gap-4 p-4 sm:p-5">
                    <SectionHeader
                      title="Live insights"
                      icon={<BarChart3 className="h-4 w-4 text-focus-text" aria-hidden="true" />}
                      meta={
                        <Badge tone="focus">
                          Over {live.currentOverNo} · {overRuns}r
                        </Badge>
                      }
                    />
                    <div className="rounded-2xl border border-line bg-surface-inset p-3.5">
                      <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-dim">
                        <span>This over</span>
                        <span className="tabular">{legalInOver}/6 legal</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {live.overBalls.map((ball) => (
                          <BallChip
                            key={ball.seq}
                            label={ball.label}
                            kind={ball.kind}
                            size="sm"
                            animated
                          />
                        ))}
                        {Array.from({ length: emptySlots }).map((_, idx) => (
                          <span
                            key={`slot-${idx}`}
                            aria-hidden="true"
                            className="inline-flex h-7 w-7 rounded-full border border-dashed border-line-strong"
                          />
                        ))}
                      </div>
                    </div>
                    <MomentumChart points={live.momentum} />
                  </Card>

                  <QuickActionsCard onSelectSection={handleSelectSection} />
                </div>

                {/* Full interactive strip directly on Home */}
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                  <div className="flex flex-col gap-5">
                    <PredictCard
                      nextOver={live.nextOver}
                      predictions={live.predictions}
                      onLock={handleLockPrediction}
                      onRequireAuth={handleOpenAuth}
                      signedIn={user !== null}
                    />
                    <LeaderboardCard
                      entries={live.leaderboard}
                      error={live.boardError}
                    />
                  </div>
                  <div className="flex flex-col gap-5">
                    <AskCard
                      signedIn={user !== null}
                      onRequireAuth={handleOpenAuth}
                      onUnauthorized={handleUnauthorized}
                    />
                    <ChatCard
                      messages={live.chat}
                      signedIn={user !== null}
                      onRequireAuth={handleOpenAuth}
                      onUnauthorized={handleUnauthorized}
                    />
                  </div>
                </div>
              </>
            )}

            {section === "feed" && (
              <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                <BallFeed feed={live.feed} />
                <MatchValueCard
                  score={live.score}
                  overRuns={overRuns}
                  momentum={live.momentum}
                  onAskClick={() => handleSelectSection("ask")}
                />
              </div>
            )}

            {section === "predict" && (
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <PredictCard
                  nextOver={live.nextOver}
                  predictions={live.predictions}
                  onLock={handleLockPrediction}
                  onRequireAuth={handleOpenAuth}
                  signedIn={user !== null}
                />
                <LeaderboardCard
                  entries={live.leaderboard}
                  error={live.boardError}
                />
              </div>
            )}

            {section === "ask" && (
              <div className="flex flex-col gap-5">
                <AskCard
                  signedIn={user !== null}
                  onRequireAuth={handleOpenAuth}
                  onUnauthorized={handleUnauthorized}
                />
                <SummaryBanner summary={live.summary} />
              </div>
            )}

            {section === "chat" && (
              <ChatCard
                messages={live.chat}
                signedIn={user !== null}
                onRequireAuth={handleOpenAuth}
                onUnauthorized={handleUnauthorized}
              />
            )}

            {section === "standings" && (
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <LeaderboardCard
                  entries={live.leaderboard}
                  error={live.boardError}
                />
                <PredictCard
                  nextOver={live.nextOver}
                  predictions={live.predictions}
                  onLock={handleLockPrediction}
                  onRequireAuth={handleOpenAuth}
                  signedIn={user !== null}
                />
              </div>
            )}
          </main>
        </div>

        <AuthDialog
          open={authOpen}
          onOpenChange={setAuthOpen}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    </MotionConfig>
  );
}

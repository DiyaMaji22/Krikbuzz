import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { LayoutGrid } from "lucide-react";
import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import type { BallMessage, Match, NavSection, ThemeId, User } from "./types";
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
import { AiCommentaryToggle } from "./components/AiCommentaryToggle";
import { AskCard } from "./components/AskCard";
import { AuthDialog } from "./components/AuthDialog";
import { BallFeed } from "./components/BallFeed";
import { ChatCard } from "./components/ChatCard";
import { EventFlash } from "./components/EventFlash";
import { LeaderboardCard } from "./components/LeaderboardCard";
import { MatchLoadingScreen } from "./components/MatchLoadingScreen";
import { MatchSelector } from "./components/MatchSelector";
import { OrbitHero } from "./components/OrbitHero";
import { OrbitRightPanels } from "./components/OrbitRightPanels";
import { PredictCard } from "./components/PredictCard";
import { SummaryBanner } from "./components/SummaryBanner";
import { Topbar } from "./components/Topbar";

const SolarSystemBg = lazy(() => import("./components/SolarSystemBg"));

class BgErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Gracefully fall back to CSS cosmic backdrop
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const THEME_STORAGE_KEY = "krikbuzz-theme";
const SELECTED_MATCHES_KEY = "krikbuzz-selected-matches";
const VALID_THEMES: ReadonlySet<ThemeId> = new Set<ThemeId>(THEME_ORDER);
const DEFAULT_THEME: ThemeId = "alabaster-silver";
const SW_READY_TIMEOUT_MS = 5000;

type AppView = "select" | "loading" | "arena";

function readInitialMatchFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const param = new URLSearchParams(window.location.search).get("match")?.trim();
  return param || null;
}

function readInitialSelectedIds(urlMatch: string | null): string[] {
  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(SELECTED_MATCHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
          if (urlMatch && !valid.includes(urlMatch)) return [urlMatch, ...valid];
          if (valid.length > 0) return valid;
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return [urlMatch ?? MATCH_ID];
}

function syncMatchUrl(matchId: string | null, mode: "push" | "replace"): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (matchId) url.searchParams.set("match", matchId);
  else url.searchParams.delete("match");
  if (url.toString() === window.location.href) return;
  window.history[mode === "push" ? "pushState" : "replaceState"]({}, "", url.toString());
}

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

export function App() {
  const [theme, setTheme] = useState<ThemeId>(readInitialTheme);
  const [initialUrlMatch] = useState<string | null>(readInitialMatchFromUrl);
  const [view, setView] = useState<AppView>(initialUrlMatch ? "arena" : "select");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    readInitialSelectedIds(initialUrlMatch),
  );
  const [activeMatchId, setActiveMatchId] = useState<string>(
    initialUrlMatch ?? MATCH_ID,
  );
  const [section, setSection] = useState<NavSection>("home");
  const [user, setUser] = useState<User | null>(() => loadStoredUser());
  const [authOpen, setAuthOpen] = useState(false);
  const [alertsStatus, setAlertsStatus] = useState<{
    tone: "ok" | "error" | "muted";
    message: string;
  } | null>(null);
  const [aiCommentary, setAiCommentary] = useState<{
    enabled: boolean;
    available: boolean;
    expiresAt: number | null;
  }>({ enabled: false, available: false, expiresAt: null });
  const [aiBusy, setAiBusy] = useState(false);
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
    try {
      window.sessionStorage.setItem(
        SELECTED_MATCHES_KEY,
        JSON.stringify(selectedIds),
      );
    } catch {
      // Ignore storage access errors
    }
  }, [selectedIds]);

  useEffect(() => {
    const onPopState = () => {
      const urlMatch = readInitialMatchFromUrl();
      if (urlMatch) {
        setActiveMatchId(urlMatch);
        setSelectedIds((prev) =>
          prev.includes(urlMatch) ? prev : [...prev, urlMatch],
        );
        setSection("home");
        setView("arena");
      } else {
        setView("select");
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch((error: unknown) => {
      console.error("service worker:", error);
    });
  }, []);

  useEffect(() => {
    let active = true;
    api<{ enabled: boolean; available: boolean; expiresAt: number | null }>(
      "/commentary/ai",
    )
      .then((state) => {
        if (active) setAiCommentary(state);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!aiCommentary.enabled || !aiCommentary.expiresAt) return;
    const delay = Math.max(250, aiCommentary.expiresAt - Date.now() + 250);
    const timer = window.setTimeout(() => {
      api<{ enabled: boolean; available: boolean; expiresAt: number | null }>(
        "/commentary/ai",
      )
        .then((state) => setAiCommentary(state))
        .catch(() => setAiCommentary((prev) => ({ ...prev, enabled: false, expiresAt: null })));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [aiCommentary.enabled, aiCommentary.expiresAt]);

  const handleToggleAiCommentary = useCallback(async () => {
    if (aiBusy || !aiCommentary.available) return;
    setAiBusy(true);
    try {
      const next = await api<{
        enabled: boolean;
        available: boolean;
        expiresAt: number | null;
      }>("/commentary/ai", { enabled: !aiCommentary.enabled });
      setAiCommentary(next);
    } catch {
      // Leave current state intact on network error
    } finally {
      setAiBusy(false);
    }
  }, [aiBusy, aiCommentary.available, aiCommentary.enabled]);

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
    matchId: activeMatchId,
    onUnauthorized: handleLogout,
    userId: user?.id ?? null,
  });

  const { nextOver, refreshMine, allMatches } = live;

  const activeMatchMeta: Match | undefined = useMemo(
    () => allMatches.find((m) => m.id === activeMatchId) ?? allMatches[0],
    [activeMatchId, allMatches],
  );

  const selectedMatches: Match[] = useMemo(() => {
    const byId = new Map(allMatches.map((m) => [m.id, m]));
    return selectedIds
      .map((id) => byId.get(id))
      .filter((m): m is Match => Boolean(m));
  }, [allMatches, selectedIds]);

  const handleAuthenticated = useCallback((token: string, nextUser: User) => {
    saveSession(token, nextUser);
    setUser(nextUser);
    setAuthOpen(false);
  }, []);

  const handleSelectSection = useCallback((next: NavSection) => {
    setSection(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleFocusAsk = useCallback(() => {
    setView("arena");
    setSection("ask");
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>('input[name="question"]')?.focus();
    }, 80);
  }, []);

  useEffect(() => {
    if (view !== "arena") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        handleFocusAsk();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleFocusAsk, view]);

  const handleToggleSelect = useCallback((matchId: string) => {
    setSelectedIds((prev) =>
      prev.includes(matchId)
        ? prev.filter((id) => id !== matchId)
        : [...prev, matchId],
    );
  }, []);

  const handleSelectAll = useCallback((ids: string[]) => {
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const handleEnterMatches = useCallback(
    (primaryMatchId?: string) => {
      const target = primaryMatchId ?? selectedIds[0] ?? MATCH_ID;
      if (primaryMatchId) {
        setSelectedIds((prev) =>
          prev.includes(primaryMatchId) ? prev : [...prev, primaryMatchId],
        );
      }
      setActiveMatchId(target);
      setSection("home");
      setView("loading");
      syncMatchUrl(target, "push");
      window.scrollTo({ top: 0 });
    },
    [selectedIds],
  );

  const handleLoadingComplete = useCallback(() => {
    setView("arena");
  }, []);

  const handleOpenMatches = useCallback(() => {
    setView("select");
    syncMatchUrl(null, "push");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleSwitchMatch = useCallback((matchId: string) => {
    setActiveMatchId(matchId);
    setSection("home");
    syncMatchUrl(matchId, "replace");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleLockPrediction = useCallback(
    async (bucket: string): Promise<string> => {
      if (!nextOver) throw new Error("Predictions are closed");
      await api(
        `/matches/${encodeURIComponent(activeMatchId)}/predictions`,
        { innings: nextOver.innings, over: nextOver.over, bucket },
        handleUnauthorized,
      );
      void refreshMine();
      return `Locked ${bucket} for over ${nextOver.over}`;
    },
    [activeMatchId, handleUnauthorized, nextOver, refreshMine],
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
      await api(
        `/matches/${encodeURIComponent(activeMatchId)}/simulate`,
        {},
        handleUnauthorized,
      );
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
  }, [activeMatchId, handleUnauthorized, user?.role]);

  const overRuns = useMemo(
    () => live.overBalls.reduce((sum, b) => sum + b.runs, 0),
    [live.overBalls],
  );
  const legalInOver = useMemo(
    () => live.overBalls.filter((b) => b.legal).length,
    [live.overBalls],
  );
  const lastBall: BallMessage | null = useMemo(() => {
    for (const entry of live.feed) {
      if (entry.kind === "ball") return entry.ball;
    }
    return null;
  }, [live.feed]);
  const lastBallKind = live.momentum.at(-1)?.kind;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen text-ink">
        {/* Persistent full-viewport Three.js cosmic solar system background */}
        <BgErrorBoundary>
          <Suspense fallback={null}>
            <SolarSystemBg
              theme={theme}
              flash={view === "arena" ? live.flash : null}
              lastBallKind={lastBallKind}
              showCenterSystem={view === "arena" && section === "home"}
            />
          </Suspense>
        </BgErrorBoundary>

        {/* Cinematic Three.js 3D loading transition */}
        <MatchLoadingScreen
          visible={view === "loading"}
          theme={theme}
          matchTitle={activeMatchMeta?.title ?? "Loading match"}
          venue={activeMatchMeta?.venue}
          selectedCount={Math.max(1, selectedIds.length)}
          onComplete={handleLoadingComplete}
        />

        <AnimatePresence mode="wait">
          {view === "select" ? (
            <motion.div
              key="selector"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="relative z-10"
            >
              <MatchSelector
                matches={allMatches}
                loading={live.loadingMatch && allMatches.length === 0}
                selectedIds={selectedIds}
                theme={theme}
                onThemeChange={setTheme}
                onToggleSelect={handleToggleSelect}
                onSelectAll={handleSelectAll}
                onClearSelection={handleClearSelection}
                onEnterMatches={handleEnterMatches}
              />
            </motion.div>
          ) : (
            <motion.div
              key="arena"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              className="relative z-10"
            >
              <EventFlash flash={view === "arena" ? live.flash : null} />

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
                onSearchClick={handleFocusAsk}
                onOpenMatches={handleOpenMatches}
              />

              <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-3 pb-16 pt-2 sm:px-5 lg:px-7">
                {/* Multi-match switcher strip when user selected multiple matches */}
                {selectedMatches.length > 1 && (
                  <div
                    aria-label="Selected matches"
                    className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-line bg-surface/55 p-1.5 shadow-card backdrop-blur-xl thin-scroll"
                  >
                    <button
                      type="button"
                      onClick={handleOpenMatches}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface-inset/70 px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                      All ({allMatches.length})
                    </button>
                    {selectedMatches.map((m) => {
                      const active = m.id === activeMatchId;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSwitchMatch(m.id)}
                          aria-current={active ? "true" : undefined}
                          className={cn(
                            "relative inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                            active
                              ? "border-line-strong bg-surface-strong text-ink shadow-card"
                              : "border-transparent text-ink-muted hover:border-line hover:text-ink",
                          )}
                        >
                          <span className="truncate max-w-[160px]">{m.title}</span>
                          {m.score && (
                            <span className="tabular font-bold text-focus-text">
                              {m.score.runs}/{m.score.wickets}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {section === "home" && (
                  <>
                    <div className="grid grid-cols-1 items-center gap-6 xl:min-h-[calc(100vh-5.75rem)] xl:grid-cols-[minmax(0,1fr)_332px]">
                      <OrbitHero
                        loading={live.loadingMatch}
                        score={live.score}
                        overNo={live.currentOverNo}
                        overRuns={overRuns}
                        legalInOver={legalInOver}
                        nextOver={live.nextOver}
                        connection={live.connection}
                        lastBall={lastBall}
                        teams={activeMatchMeta?.teams}
                        venue={activeMatchMeta?.venue}
                        onPredictClick={() => handleSelectSection("predict")}
                        onAskClick={handleFocusAsk}
                      />
                      <OrbitRightPanels
                        score={live.score}
                        overRuns={overRuns}
                        nextOver={live.nextOver}
                        momentum={live.momentum}
                        leaderboard={live.leaderboard}
                        feed={live.feed}
                        onViewFeed={() => handleSelectSection("feed")}
                        onViewStandings={() => handleSelectSection("standings")}
                        onViewPredict={() => handleSelectSection("predict")}
                        aiToggle={
                          <AiCommentaryToggle
                            compact
                            enabled={aiCommentary.enabled}
                            available={aiCommentary.available}
                            busy={aiBusy}
                            onToggle={handleToggleAiCommentary}
                          />
                        }
                      />
                    </div>

                    <SummaryBanner summary={live.summary} />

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
                          matchId={activeMatchId}
                          signedIn={user !== null}
                          onRequireAuth={handleOpenAuth}
                          onUnauthorized={handleUnauthorized}
                        />
                        <ChatCard
                          matchId={activeMatchId}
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
                  <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_332px]">
                    <BallFeed
                      feed={live.feed}
                      aiToggle={
                        <AiCommentaryToggle
                          enabled={aiCommentary.enabled}
                          available={aiCommentary.available}
                          busy={aiBusy}
                          onToggle={handleToggleAiCommentary}
                        />
                      }
                    />
                    <OrbitRightPanels
                      score={live.score}
                      overRuns={overRuns}
                      nextOver={live.nextOver}
                      momentum={live.momentum}
                      leaderboard={live.leaderboard}
                      feed={live.feed}
                      onViewFeed={() => handleSelectSection("feed")}
                      onViewStandings={() => handleSelectSection("standings")}
                      onViewPredict={() => handleSelectSection("predict")}
                      aiToggle={
                        <AiCommentaryToggle
                          compact
                          enabled={aiCommentary.enabled}
                          available={aiCommentary.available}
                          busy={aiBusy}
                          onToggle={handleToggleAiCommentary}
                        />
                      }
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
                      matchId={activeMatchId}
                      signedIn={user !== null}
                      onRequireAuth={handleOpenAuth}
                      onUnauthorized={handleUnauthorized}
                    />
                    <SummaryBanner summary={live.summary} />
                  </div>
                )}

                {section === "chat" && (
                  <ChatCard
                    matchId={activeMatchId}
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
            </motion.div>
          )}
        </AnimatePresence>

        <AuthDialog
          open={authOpen}
          onOpenChange={setAuthOpen}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    </MotionConfig>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, getToken } from "../lib/api";
import { MOMENTUM_SLOTS, outcomeOf } from "../lib/utils";
import type {
  BallMessage,
  ChatMessage,
  ConnectionState,
  FeedEntry,
  FlashEvent,
  LeaderboardEntry,
  Match,
  MomentumPoint,
  Over,
  OverBall,
  Prediction,
  Score,
  SummaryMessage,
  WsMessage,
} from "../types";

const MAX_FEED_ITEMS = 60;
const MAX_CHAT_ITEMS = 60;
const FLASH_DURATION_MS = 2400;
const POLL_INTERVAL_MS = 10_000;
const INITIAL_RETRY_MS = 1000;
const MAX_RETRY_MS = 30_000;

const FLASH_LABELS = {
  four: "FOUR!",
  six: "SIX!",
  wicket: "WICKET!",
} as const;

export interface UseMatchLiveOptions {
  matchId: string;
  onUnauthorized: () => void;
  userId: number | null;
  teams?: [string, string];
}

export function useMatchLive(options: UseMatchLiveOptions) {
  const { matchId, userId } = options;

  const [loadingMatch, setLoadingMatch] = useState(true);
  const [connection, setConnection] = useState<ConnectionState>(() =>
    typeof navigator !== "undefined" && !navigator.onLine
      ? "offline"
      : "connecting",
  );
  const [allMatches, setAllMatches] = useState<Match[]>([]);
  const [score, setScore] = useState<Score | null>(null);
  const [nextOver, setNextOver] = useState<Over | null>(null);
  const [currentOverNo, setCurrentOverNo] = useState<number>(0);
  const [overBalls, setOverBalls] = useState<OverBall[]>([]);
  const [momentum, setMomentum] = useState<MomentumPoint[]>([]);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [summary, setSummary] = useState<SummaryMessage | null>(null);
  const [flash, setFlash] = useState<FlashEvent | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<Prediction[]>([]);

  const activeMatchIdRef = useRef(matchId);
  const epochRef = useRef(0);
  const lastSeqRef = useRef(0);
  const flashAfterSeqRef = useRef(Number.POSITIVE_INFINITY);
  const currentOverKeyRef = useRef("");
  const currentInningsKeyRef = useRef("");
  const retryDelayRef = useRef(INITIAL_RETRY_MS);
  const chatCounterRef = useRef(0);
  const flashCounterRef = useRef(0);
  const flashTimerRef = useRef<number | undefined>(undefined);
  const reconnectTimerRef = useRef<number | undefined>(undefined);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);
  const onUnauthorizedRef = useRef(options.onUnauthorized);
  const userIdRef = useRef(userId);

  onUnauthorizedRef.current = options.onUnauthorized;
  userIdRef.current = userId;

  const clearPredictions = useCallback(() => {
    setPredictions([]);
  }, []);

  const clearFlashTimer = useCallback(() => {
    if (flashTimerRef.current !== undefined) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = undefined;
    }
  }, []);

  const resetMatchState = useCallback(
    (match: Match) => {
      lastSeqRef.current = Math.max(0, match.lastSeq - 30);
      flashAfterSeqRef.current = match.lastSeq;
      currentOverKeyRef.current = "";
      currentInningsKeyRef.current = "";
      clearFlashTimer();
      setFlash(null);
      setFeed([]);
      setOverBalls([]);
      setMomentum([]);
      setSummary(null);
      setCurrentOverNo(0);
      setScore(match.score);
      setNextOver(match.nextOver);
      reconnectRef.current?.();
    },
    [clearFlashTimer],
  );

  const syncMatchSnapshot = useCallback(
    async (
      targetMatchId: string,
      isCancelled: () => boolean,
      isInitial = false,
    ) => {
      try {
        const { matches } = await api<{ matches: Match[] }>("/matches");
        if (isCancelled()) return;
        setAllMatches(matches);
        const match = matches.find((m) => m.id === targetMatchId);
        if (!match) return;
        if (match.lastSeq < lastSeqRef.current) {
          resetMatchState(match);
        } else if (
          isInitial ||
          flashAfterSeqRef.current === Number.POSITIVE_INFINITY
        ) {
          flashAfterSeqRef.current = match.lastSeq;
          if (isInitial || match.score) setScore(match.score);
          setNextOver(match.nextOver);
          if (isInitial) {
            lastSeqRef.current = Math.max(0, match.lastSeq - 30);
          }
        }
      } catch (error) {
        if (!isCancelled()) {
          console.error(isInitial ? "initial match fetch:" : "matches:", error);
        }
      }
    },
    [resetMatchState],
  );

  const refreshMine = useCallback(async () => {
    const requestUserId = userIdRef.current;
    const requestMatchId = activeMatchIdRef.current;
    const requestEpoch = epochRef.current;
    if (requestUserId === null || !getToken()) return;
    try {
      const { predictions: rows } = await api<{ predictions: Prediction[] }>(
        `/matches/${encodeURIComponent(requestMatchId)}/predictions/me`,
        undefined,
        () => onUnauthorizedRef.current(),
      );
      if (
        mountedRef.current &&
        epochRef.current === requestEpoch &&
        activeMatchIdRef.current === requestMatchId &&
        userIdRef.current === requestUserId
      ) {
        setPredictions(rows);
      }
    } catch (error) {
      if (epochRef.current === requestEpoch) {
        console.error("predictions:", error);
      }
    }
  }, []);

  const refreshBoard = useCallback(async () => {
    const requestMatchId = activeMatchIdRef.current;
    const requestEpoch = epochRef.current;
    const isCancelled = () =>
      !mountedRef.current ||
      epochRef.current !== requestEpoch ||
      activeMatchIdRef.current !== requestMatchId;

    if (userIdRef.current !== null) {
      void refreshMine();
    }

    const fetchLeaderboard = (async () => {
      try {
        const { leaderboard: rows } = await api<{
          leaderboard: LeaderboardEntry[];
        }>(`/matches/${encodeURIComponent(requestMatchId)}/leaderboard`);
        if (isCancelled()) return;
        setLeaderboard(rows);
        setBoardError(null);
      } catch (error) {
        if (isCancelled()) return;
        console.error("leaderboard:", error);
        setBoardError("Leaderboard unavailable");
      }
    })();

    await Promise.all([
      syncMatchSnapshot(requestMatchId, isCancelled, false),
      fetchLeaderboard,
    ]);
  }, [refreshMine, syncMatchSnapshot]);

  const handleBallMessage = useCallback(
    (message: BallMessage) => {
      const isNewSeq = message.seq > lastSeqRef.current;
      const isLiveBall = isNewSeq && message.seq > flashAfterSeqRef.current;

      let switchedInnings = false;
      let switchedOver = false;
      const { label, kind } = outcomeOf(message);

      if (isNewSeq) {
        lastSeqRef.current = message.seq;

        const cycle = message.cycle ?? 0;
        const overKey = `${cycle}-${message.innings}-${message.over}`;
        const inningsKey = `${cycle}-${message.innings}-${message.score.target ?? "first"}`;
        switchedInnings =
          currentInningsKeyRef.current !== "" &&
          currentInningsKeyRef.current !== inningsKey;
        currentInningsKeyRef.current = inningsKey;

        if (currentOverKeyRef.current !== overKey) {
          currentOverKeyRef.current = overKey;
          switchedOver = true;
        }
      }

      const dividerEntry: FeedEntry | null = switchedInnings
        ? {
            kind: "divider",
            id: `inn-${message.cycle ?? 0}-${message.innings}-${message.seq}`,
            innings: message.innings,
          }
        : null;

      setFeed((prev) => {
        const existingIndex = prev.findIndex(
          (entry) => entry.kind === "ball" && entry.ball.seq === message.seq,
        );
        if (existingIndex !== -1) {
          const next = [...prev];
          const existing = next[existingIndex];
          if (existing && existing.kind === "ball") {
            next[existingIndex] = {
              kind: "ball",
              ball: {
                ...message,
                commentary: message.commentary ?? existing.ball.commentary,
              },
            };
          }
          return next;
        }

        if (!isNewSeq) return prev;

        const ballEntry: FeedEntry = { kind: "ball", ball: message };
        const next = dividerEntry
          ? [ballEntry, dividerEntry, ...prev]
          : [ballEntry, ...prev];
        return next.slice(0, MAX_FEED_ITEMS);
      });

      if (!isNewSeq) return;

      const overBall: OverBall = {
        seq: message.seq,
        label,
        kind,
        runs: message.runs,
        legal: message.extra === null,
      };
      const momentumPoint: MomentumPoint = {
        seq: message.seq,
        runs: message.runs,
        kind,
      };

      setCurrentOverNo(message.over);
      setOverBalls((prev) => (switchedOver ? [overBall] : [...prev, overBall]));
      setMomentum((prev) =>
        switchedInnings
          ? [momentumPoint]
          : [...prev, momentumPoint].slice(-MOMENTUM_SLOTS),
      );
      setScore(message.score);
      setNextOver(message.nextOver);

      if (
        isLiveBall &&
        (kind === "four" || kind === "six" || kind === "wicket")
      ) {
        clearFlashTimer();
        flashCounterRef.current += 1;
        setFlash({
          id: flashCounterRef.current,
          label: FLASH_LABELS[kind],
          kind,
        });
        flashTimerRef.current = window.setTimeout(() => {
          setFlash(null);
          flashTimerRef.current = undefined;
        }, FLASH_DURATION_MS);
      }
    },
    [clearFlashTimer],
  );

  useEffect(() => {
    let cancelled = false;
    mountedRef.current = true;
    activeMatchIdRef.current = matchId;
    epochRef.current += 1;
    const effectEpoch = epochRef.current;

    const clearReconnectTimer = () => {
      if (reconnectTimerRef.current !== undefined) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = undefined;
      }
    };

    const closeSocket = () => {
      const socket = socketRef.current;
      socketRef.current = null;
      if (!socket) return;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
    };

    // Reset all per-match live state and refs immediately on match switch.
    clearReconnectTimer();
    clearFlashTimer();
    closeSocket();
    lastSeqRef.current = 0;
    flashAfterSeqRef.current = Number.POSITIVE_INFINITY;
    currentOverKeyRef.current = "";
    currentInningsKeyRef.current = "";
    retryDelayRef.current = INITIAL_RETRY_MS;
    setLoadingMatch(true);
    setConnection(
      typeof navigator !== "undefined" && !navigator.onLine
        ? "offline"
        : "connecting",
    );
    setFeed([]);
    setOverBalls([]);
    setCurrentOverNo(0);
    setMomentum([]);
    setChat([]);
    setSummary(null);
    setFlash(null);
    setScore(null);
    setNextOver(null);
    setLeaderboard([]);
    setBoardError(null);
    setPredictions([]);

    const isStale = () => cancelled || epochRef.current !== effectEpoch;

    const scheduleReconnect = () => {
      if (isStale()) return;
      clearReconnectTimer();
      if (!navigator.onLine) {
        setConnection("offline");
        return;
      }
      setConnection("reconnecting");
      const delay = retryDelayRef.current + Math.random() * 1000;
      retryDelayRef.current = Math.min(retryDelayRef.current * 2, MAX_RETRY_MS);
      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = undefined;
        connect();
      }, delay);
    };

    const connect = () => {
      if (isStale()) return;
      clearReconnectTimer();
      closeSocket();
      if (!navigator.onLine) {
        setConnection("offline");
        return;
      }

      const scheme = location.protocol === "https:" ? "wss" : "ws";
      const since = Math.max(0, lastSeqRef.current - 6);
      const socket = new WebSocket(
        `${scheme}://${location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`,
      );
      socketRef.current = socket;

      socket.onopen = () => {
        if (isStale() || socketRef.current !== socket) return;
        retryDelayRef.current = INITIAL_RETRY_MS;
        setConnection("live");
        setChat([]);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        if (isStale() || socketRef.current !== socket) return;
        let message: WsMessage;
        try {
          message = JSON.parse(event.data) as WsMessage;
        } catch (error) {
          console.error("Invalid message:", error);
          return;
        }

        if (message.type === "chat") {
          chatCounterRef.current += 1;
          const entry: ChatMessage = {
            type: "chat",
            id: `chat-${chatCounterRef.current}`,
            name: message.name,
            text: message.text,
          };
          setChat((prev) => [entry, ...prev].slice(0, MAX_CHAT_ITEMS));
          return;
        }

        if (message.type === "summary") {
          setSummary(message);
          return;
        }

        handleBallMessage(message);
      };

      socket.onclose = () => {
        if (socketRef.current === socket) {
          socketRef.current = null;
        }
        if (!isStale()) {
          scheduleReconnect();
        }
      };

      socket.onerror = () => {
        // Reconnection is handled by onclose.
      };
    };

    const onOnline = () => {
      if (isStale()) return;
      retryDelayRef.current = INITIAL_RETRY_MS;
      clearReconnectTimer();
      const active = socketRef.current;
      if (!active || active.readyState === WebSocket.CLOSED) {
        setConnection("connecting");
        connect();
      }
    };

    const onOffline = () => {
      if (isStale()) return;
      clearReconnectTimer();
      closeSocket();
      setConnection("offline");
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !isStale()) {
        void refreshBoard();
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibilityChange);

    const start = async () => {
      try {
        await syncMatchSnapshot(matchId, isStale, true);
      } finally {
        if (!isStale()) {
          setLoadingMatch(false);
        }
      }

      if (isStale()) return;
      reconnectRef.current = connect;
      connect();
      void refreshBoard();
    };

    void start();
    const pollTimer = window.setInterval(() => {
      if (!document.hidden && !isStale()) {
        void refreshBoard();
      }
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      mountedRef.current = false;
      reconnectRef.current = null;
      window.clearInterval(pollTimer);
      clearReconnectTimer();
      clearFlashTimer();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      closeSocket();
    };
  }, [
    matchId,
    clearFlashTimer,
    handleBallMessage,
    refreshBoard,
    syncMatchSnapshot,
  ]);

  useEffect(() => {
    if (userId === null) {
      setPredictions([]);
    } else {
      void refreshMine();
    }
  }, [userId, matchId, refreshMine]);

  return useMemo(
    () => ({
      loadingMatch,
      connection,
      allMatches,
      score,
      nextOver,
      currentOverNo,
      overBalls,
      momentum,
      feed,
      chat,
      summary,
      flash,
      leaderboard,
      boardError,
      predictions,
      refreshBoard,
      refreshMine,
      clearPredictions,
    }),
    [
      loadingMatch,
      connection,
      allMatches,
      score,
      nextOver,
      currentOverNo,
      overBalls,
      momentum,
      feed,
      chat,
      summary,
      flash,
      leaderboard,
      boardError,
      predictions,
      refreshBoard,
      refreshMine,
      clearPredictions,
    ],
  );
}

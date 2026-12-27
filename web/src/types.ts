export type ThemeId =
  | "obsidian-silver"
  | "alabaster-silver"
  | "sky-daylight";

export type NavSection =
  | "home"
  | "feed"
  | "predict"
  | "ask"
  | "chat"
  | "standings";

export type OutcomeKind = "dot" | "run" | "four" | "six" | "wicket" | "extra";

export type ConnectionState = "connecting" | "live" | "reconnecting" | "offline";

export interface User {
  id: number;
  email: string;
  name: string;
  role: "fan" | "admin";
}

export interface Score {
  innings: number;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  target: number | null;
  status: string | null;
}

export interface Over {
  innings: number;
  over: number;
}

export type MatchCategory = "Franchise" | "International" | "Legends";

export interface Match {
  id: string;
  title: string;
  status: string;
  lastSeq: number;
  score: Score | null;
  nextOver: Over | null;
  teams?: [string, string];
  venue?: string;
  category?: MatchCategory;
}

export interface Prediction {
  cycle?: number;
  innings: number;
  over: number;
  bucket: string;
  points: number | null;
}

export interface LeaderboardEntry {
  name: string;
  points: number;
}

export interface BallMessage {
  type: "ball" | "commentary";
  seq: number;
  cycle?: number;
  innings: number;
  over: number;
  ballNo: number;
  batter: string;
  bowler: string;
  batterRuns?: number;
  runs: number;
  wicket: number;
  extra: "wide" | "noball" | null;
  commentary: string | null;
  score: Score;
  nextOver: Over | null;
}

export interface ChatMessage {
  type: "chat";
  id: string;
  name: string;
  text: string;
}

export interface SummaryMessage {
  type: "summary";
  headline: string;
  highlights: string[];
}

export type WsMessage =
  | BallMessage
  | Omit<ChatMessage, "id">
  | SummaryMessage;

export type FeedEntry =
  | { kind: "ball"; ball: BallMessage }
  | { kind: "divider"; id: string; innings: number };

export interface OverBall {
  seq: number;
  label: string;
  kind: OutcomeKind;
  runs: number;
  legal: boolean;
}

export interface MomentumPoint {
  seq: number;
  runs: number;
  kind: OutcomeKind;
}

export interface FlashEvent {
  id: number;
  label: "FOUR!" | "SIX!" | "WICKET!";
  kind: "four" | "six" | "wicket";
}

import webpush, { PushSubscription } from "web-push";
import { db } from "./db";

const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
export const pushKey = VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY ? VAPID_PUBLIC_KEY : null;
if (pushKey) webpush.setVapidDetails(VAPID_SUBJECT || "mailto:admin@example.com", pushKey, VAPID_PRIVATE_KEY ?? "");
db.exec("CREATE TABLE IF NOT EXISTS subscriptions(endpoint TEXT PRIMARY KEY, data TEXT)");

// Only known push services, so a client cannot make the server call arbitrary hosts
const pushHost = /^https:\/\/(fcm\.googleapis\.com|[\w.-]+\.(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))\//;
const base64url = /^[A-Za-z0-9_-]+={0,2}$/;
const isBase64urlBytes = (value: unknown, bytes: number): value is string =>
  typeof value === "string" && base64url.test(value) && Buffer.from(value, "base64url").length === bytes;

export function subscribe(input: Partial<PushSubscription>): boolean {
  const { endpoint, keys } = input;
  if (
    typeof endpoint !== "string" || endpoint.length > 2048 || !pushHost.test(endpoint) ||
    !isBase64urlBytes(keys?.auth, 16) || !isBase64urlBytes(keys?.p256dh, 65)
  ) return false;
  db.prepare("INSERT OR REPLACE INTO subscriptions VALUES(?,?)").run(endpoint, JSON.stringify({ endpoint, keys }));
  return true;
}

export function notifyWicket(body: string): void {
  if (!pushKey) return;
  for (const row of db.prepare("SELECT endpoint,data FROM subscriptions").all() as unknown as { endpoint: string; data: string }[]) {
    let subscription: PushSubscription;
    try {
      subscription = JSON.parse(row.data) as PushSubscription;
    } catch (error) {
      console.error("push:", error);
      continue;
    }
    webpush.sendNotification(subscription, body, { TTL: 60 }).catch((error: { statusCode?: number } | null | undefined) => {
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        try { db.prepare("DELETE FROM subscriptions WHERE endpoint=?").run(row.endpoint); }
        catch (deleteError) { console.error("push delete:", deleteError); }
      } else console.error("push:", error);
    });
  }
}

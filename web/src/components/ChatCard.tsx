import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ChatMessage } from "../types";
import { ApiError, api } from "../lib/api";
import { MATCH_ID } from "../lib/utils";
import { Avatar, Badge, Button, Card, EmptyState, Input, SectionHeader, StatusNote } from "./ui/primitives";

export interface ChatCardProps {
  matchId?: string;
  messages: ChatMessage[];
  signedIn: boolean;
  onRequireAuth: () => void;
  onUnauthorized: () => void;
}

export function ChatCard({
  matchId = MATCH_ID,
  messages,
  signedIn,
  onRequireAuth,
  onUnauthorized,
}: ChatCardProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef(false);

  useEffect(() => {
    setError(null);
  }, [signedIn]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || pendingRef.current) return;

    if (!signedIn) {
      onRequireAuth();
      setError("Log in to join the fan chat.");
      return;
    }

    pendingRef.current = true;
    setSending(true);
    setError(null);

    try {
      await api<{ ok: boolean }>(
        `/matches/${encodeURIComponent(matchId)}/chat`,
        { text: trimmed },
        onUnauthorized,
      );
      setText("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Log in to join the fan chat.");
      } else {
        setError(err instanceof Error ? err.message : "Could not send message.");
      }
    } finally {
      pendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader
        icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
        title="Fan chat"
        meta={<Badge tone="complement">Moderated</Badge>}
      />

      <div className="flex flex-col gap-3">
        {messages.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />}
            text="Stadium is quiet — be the first to drop a reaction."
          />
        ) : (
          <ul
            aria-label="Fan chat messages"
            aria-live="off"
            className="flex max-h-[260px] flex-col gap-2 overflow-y-auto pr-1 thin-scroll"
          >
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.li
                  key={msg.id}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  className="flex items-start gap-2.5 rounded-xl border border-line/70 bg-surface-inset px-3 py-2"
                >
                  <Avatar name={msg.name} size="sm" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-ink-muted">
                      {msg.name}
                    </div>
                    <p className="break-words text-sm leading-snug text-ink">{msg.text}</p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <Input
            name="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Say something to the stands…"
            aria-label="Chat message"
            maxLength={300}
            className="min-w-0 flex-1"
          />
          <Button
            type="submit"
            variant="primary"
            disabled={sending || !text.trim()}
            aria-label="Send chat message"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send
          </Button>
        </form>

        {error && <StatusNote tone="error" message={error} />}
      </div>
    </Card>
  );
}

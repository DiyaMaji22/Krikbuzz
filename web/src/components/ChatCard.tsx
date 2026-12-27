import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, Mic, MicOff, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ChatMessage } from "../types";
import { useVoiceInput } from "../hooks/useVoiceInput";
import { ApiError, api } from "../lib/api";
import { MATCH_ID } from "../lib/utils";
import { Avatar, Badge, Button, Card, EmptyState, Input, SectionHeader, StatusNote } from "./ui/primitives";

const MAX_CHAT_LENGTH = 300;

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
  const voiceBaseRef = useRef("");

  const voice = useVoiceInput({
    interimResults: true,
    onStart: () => {
      voiceBaseRef.current = text.trim();
      setError(null);
    },
    onResult: (transcript) => {
      const prefix = voiceBaseRef.current;
      const merged = prefix ? `${prefix} ${transcript}` : transcript;
      setText(merged.slice(0, MAX_CHAT_LENGTH));
    },
    onError: (msg) => {
      setError(msg);
    },
  });

  useEffect(() => {
    setError(null);
  }, [signedIn]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (voice.listening) voice.stop();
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
      voiceBaseRef.current = "";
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
            maxLength={MAX_CHAT_LENGTH}
            className="min-w-0 flex-1"
          />
          {voice.supported && (
            <Button
              type="button"
              variant={voice.listening ? "complement" : "outline"}
              size="icon"
              onClick={voice.toggle}
              aria-label={voice.listening ? "Stop voice input" : "Speak chat message"}
              aria-pressed={voice.listening}
            >
              {voice.listening ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          )}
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

        <div role="status" aria-live="polite" aria-atomic="true">
          <AnimatePresence>
            {voice.listening && (
              <motion.div
                key="chat-listening"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="rounded-xl border border-complement/35 bg-complement-soft px-3.5 py-2 text-xs font-medium text-ink"
              >
                <span className="animate-pulse">Listening… review text and press Send.</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {error && <StatusNote tone="error" message={error} />}
      </div>
    </Card>
  );
}

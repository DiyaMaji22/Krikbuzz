import { AnimatePresence, motion } from "framer-motion";
import { Mic, MicOff, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, api } from "../lib/api";
import { MATCH_ID, cn } from "../lib/utils";
import { Badge, Button, Card, Input, SectionHeader, StatusNote } from "./ui/primitives";

const QUICK_QUESTIONS = [
  "Score?",
  "Run rate",
  "Top scorer",
  "Most wickets",
  "Partnership",
  "Last over",
] as const;

interface SpeechRecognitionResultLike {
  readonly transcript: string;
}

interface SpeechRecognitionEventLike {
  readonly results: ArrayLike<ArrayLike<SpeechRecognitionResultLike> | undefined>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort?(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface AskCardProps {
  matchId?: string;
  signedIn: boolean;
  onRequireAuth: () => void;
  onUnauthorized: () => void;
}

export function AskCard({
  matchId = MATCH_ID,
  signedIn,
  onRequireAuth,
  onUnauthorized,
}: AskCardProps) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const pendingRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setVoiceSupported(getSpeechRecognitionCtor() !== null);
    return () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        if (typeof recognition.abort === "function") {
          recognition.abort();
        } else {
          recognition.stop();
        }
      }
      if (typeof window !== "undefined") {
        window.speechSynthesis?.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (signedIn) {
      setError(null);
    } else {
      setAnswer(null);
    }
  }, [signedIn]);

  async function submitQuestion(raw: string, fromVoice = false) {
    const trimmed = raw.trim();
    if (!trimmed || pendingRef.current) return;

    if (!signedIn) {
      onRequireAuth();
      setError("Log in to ask match stats.");
      return;
    }

    pendingRef.current = true;
    setLoading(true);
    setError(null);
    setAnswer(null);

    try {
      const data = await api<{ answer: string }>(
        `/matches/${encodeURIComponent(matchId)}/ask`,
        { question: trimmed },
        onUnauthorized,
      );
      setAnswer(data.answer);
      if (
        fromVoice &&
        typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        typeof SpeechSynthesisUtterance !== "undefined"
      ) {
        try {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(data.answer));
        } catch {
          // Ignore speech synthesis failures
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Log in to ask match stats.");
      } else {
        setError(err instanceof Error ? err.message : "Could not fetch match answer.");
      }
    } finally {
      pendingRef.current = false;
      setLoading(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion(question, false);
  }

  function handleChipClick(prompt: string) {
    setQuestion(prompt);
    void submitQuestion(prompt, false);
  }

  function toggleVoice() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const Engine = getSpeechRecognitionCtor();
    if (!Engine) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new Engine();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (!transcript) return;
      setQuestion(transcript);
      void submitQuestion(transcript, true);
    };

    recognition.onerror = (event) => {
      setListening(false);
      setError(`Voice input failed: ${event.error}`);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setError(null);
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setError("Could not start microphone.");
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader
        icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
        title="Ask the match"
        meta={<Badge tone="brand">SQL-verified</Badge>}
      />

      <div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick match questions">
            {QUICK_QUESTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleChipClick(item)}
                disabled={loading}
                className={cn(
                  "rounded-full border border-line bg-surface-inset px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors",
                  "hover:border-brand/45 hover:bg-brand-soft hover:text-ink",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
                  "disabled:opacity-50",
                )}
              >
                {item}
              </button>
            ))}
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
            <Input
              name="question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about score, batters, bowlers…"
              aria-label="Ask a question about the match"
              maxLength={200}
              className="min-w-0 flex-1"
            />
            {voiceSupported && (
              <Button
                type="button"
                variant={listening ? "complement" : "outline"}
                size="icon"
                onClick={toggleVoice}
                aria-label={listening ? "Stop voice input" : "Ask by voice"}
                aria-pressed={listening}
              >
                {listening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              disabled={loading || !question.trim()}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Ask
            </Button>
          </form>
        </div>

        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={loading || answer || listening ? "mt-3" : undefined}
        >
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="rounded-xl border border-brand/30 bg-brand-soft px-3.5 py-2.5 text-sm text-ink-muted"
              >
                <span className="animate-pulse">Checking match stats…</span>
              </motion.div>
            ) : answer ? (
              <motion.div
                key={answer}
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ type: "spring", stiffness: 380, damping: 28 }}
                className="rounded-xl border border-brand/30 bg-brand-soft px-3.5 py-2.5 text-sm leading-relaxed text-ink"
              >
                {answer}
              </motion.div>
            ) : listening ? (
              <motion.div
                key="listening"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="rounded-xl border border-complement/35 bg-complement-soft px-3.5 py-2.5 text-sm text-ink"
              >
                <span className="animate-pulse">Listening…</span>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {error && <StatusNote tone="error" message={error} className="mt-3" />}
      </div>
    </Card>
  );
}

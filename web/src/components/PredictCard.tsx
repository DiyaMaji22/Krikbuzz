import * as RadioGroup from "@radix-ui/react-radio-group";
import { motion } from "framer-motion";
import { Target } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Over, Prediction } from "../types";
import { ApiError } from "../lib/api";
import { cn } from "../lib/utils";
import { Badge, Button, Card, SectionHeader, StatusNote } from "./ui/primitives";

const BUCKETS = [
  { value: "0-5", label: "0-5", hint: "Tight" },
  { value: "6-10", label: "6-10", hint: "Steady" },
  { value: "11+", label: "11+", hint: "Big over" },
] as const;

export interface PredictCardProps {
  nextOver: Over | null;
  predictions: Prediction[];
  onLock: (bucket: string) => Promise<string>;
  onRequireAuth: () => void;
  signedIn: boolean;
}

export function PredictCard({
  nextOver,
  predictions,
  onLock,
  onRequireAuth,
  signedIn,
}: PredictCardProps) {
  const [bucket, setBucket] = useState<string>(BUCKETS[1].value);
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; message: string } | null>(null);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (signedIn) {
      setNote((prev) => (prev?.tone === "error" ? null : prev));
    }
  }, [signedIn]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nextOver || pendingRef.current) return;

    if (!signedIn) {
      onRequireAuth();
      setNote({ tone: "error", message: "Log in to lock your over prediction." });
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setNote(null);

    try {
      const msg = await onLock(bucket);
      setNote({ tone: "ok", message: msg });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNote({ tone: "error", message: "Log in to lock your over prediction." });
      } else {
        setNote({
          tone: "error",
          message: err instanceof Error ? err.message : "Could not lock prediction.",
        });
      }
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader
        icon={<Target className="h-4 w-4" aria-hidden="true" />}
        title="Predict next over"
        meta={nextOver ? `Innings ${nextOver.innings}` : "Closed"}
      />

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <RadioGroup.Root
          value={bucket}
          onValueChange={setBucket}
          aria-label="Predicted runs in the next over"
          className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface-inset p-1.5"
        >
          {BUCKETS.map((option) => {
            const active = bucket === option.value;
            return (
              <RadioGroup.Item
                key={option.value}
                value={option.value}
                disabled={!nextOver || pending}
                className={cn(
                  "relative flex flex-col items-center justify-center rounded-xl px-2 py-2.5 text-center transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/70",
                  "disabled:opacity-50",
                  active ? "text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="predict-bucket-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-brand/45 bg-brand-soft shadow-glow-brand"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 text-sm font-bold tabular">{option.label}</span>
                <span className="relative z-10 text-[11px] font-medium text-ink-muted">
                  {option.hint}
                </span>
              </RadioGroup.Item>
            );
          })}
        </RadioGroup.Root>

        <Button
          type="submit"
          variant="complement"
          fullWidth
          disabled={!nextOver || pending}
        >
          {pending
            ? "Locking…"
            : nextOver
              ? `Lock over ${nextOver.over}`
              : "Predictions closed"}
        </Button>

        {note && <StatusNote tone={note.tone} message={note.message} />}
      </form>

      {predictions.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-dim">
            Recent picks
          </div>
          <ul className="flex flex-col gap-1.5">
            {predictions.map((pred, index) => {
              let badgeTone: "focus" | "complement" | "neutral" | "brand" = "brand";
              let badgeText = "Live";
              if (pred.points !== null) {
                if (pred.points >= 10) {
                  badgeTone = "focus";
                  badgeText = `+${pred.points}`;
                } else if (pred.points > 0) {
                  badgeTone = "complement";
                  badgeText = `+${pred.points}`;
                } else {
                  badgeTone = "neutral";
                  badgeText = "0 pts";
                }
              }

              return (
                <li
                  key={`${pred.cycle ?? 0}-${pred.innings}-${pred.over}-${pred.bucket}-${index}`}
                  className="flex items-center justify-between rounded-xl border border-line/70 bg-surface-inset px-3 py-2 text-xs"
                >
                  <span className="font-medium text-ink-muted tabular">
                    Inn {pred.innings}, Ov {pred.over} ·{" "}
                    <span className="font-semibold text-ink">{pred.bucket}</span>
                  </span>
                  <Badge tone={badgeTone}>{badgeText}</Badge>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}

import { Sparkles } from "lucide-react";
import { cn } from "../lib/utils";

export interface AiCommentaryToggleProps {
  enabled: boolean;
  available: boolean;
  busy: boolean;
  onToggle: () => void;
  compact?: boolean;
}

export function AiCommentaryToggle({
  enabled,
  available,
  busy,
  onToggle,
  compact = false,
}: AiCommentaryToggleProps) {
  const label = !available ? "AI off" : enabled ? "AI live" : "AI off";
  const title = !available
    ? "No LLM API key configured — using local fallback commentary"
    : enabled
      ? "Live AI commentary ON (auto-turns off after 5 min). Click for local fallback."
      : "Using local fallback commentary. Click to enable live AI commentary.";

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy || !available}
      aria-pressed={enabled}
      aria-label={title}
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border font-semibold transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-complement/70",
        "disabled:cursor-not-allowed disabled:opacity-55",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]",
        enabled
          ? "border-transparent bg-complement text-complement-ink shadow-glow-complement hover:bg-complement-bright"
          : "border-line-strong bg-surface-inset text-ink-muted hover:border-complement/50 hover:text-ink",
      )}
    >
      <Sparkles className={cn(compact ? "h-2.5 w-2.5" : "h-3 w-3")} aria-hidden="true" />
      <span>{label}</span>
      {enabled && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-current animate-pulse"
        />
      )}
    </button>
  );
}

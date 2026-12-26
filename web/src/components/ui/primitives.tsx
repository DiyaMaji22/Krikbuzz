import { motion, type HTMLMotionProps } from "framer-motion";
import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { avatarBgClass, cn, initials, outcomeChipClass } from "../../lib/utils";
import type { OutcomeKind } from "../../types";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-surface shadow-card backdrop-blur-xl",
        className,
      )}
    >
      {children}
    </div>
  );
}

type ButtonVariant = "primary" | "complement" | "focus" | "ghost" | "outline";
type ButtonSize = "sm" | "md" | "icon";
type ButtonShape = "default" | "pill";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-brand-ink shadow-glow-brand hover:bg-brand-deep",
  complement:
    "bg-complement text-complement-ink shadow-glow-complement hover:bg-complement-bright",
  focus: "bg-focus text-focus-ink shadow-glow-focus hover:brightness-95",
  ghost: "bg-transparent text-ink-muted hover:bg-surface-strong hover:text-ink",
  outline:
    "border border-line-strong bg-surface-inset text-ink hover:border-brand/50 hover:bg-brand-soft",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-xs",
  md: "h-10 gap-2 px-4 text-sm",
  icon: "h-9 w-9 p-0",
};

const BUTTON_ROUNDING: Record<ButtonSize, string> = {
  sm: "rounded-lg",
  md: "rounded-xl",
  icon: "rounded-xl",
};

export type ButtonProps = Omit<HTMLMotionProps<"button">, "ref"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  fullWidth?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      shape = "default",
      fullWidth = false,
      disabled,
      type = "button",
      className,
      ...props
    },
    ref,
  ) {
    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={disabled}
        whileTap={disabled ? undefined : { scale: 0.97 }}
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={cn(
          "inline-flex shrink-0 items-center justify-center font-semibold tracking-tight transition-colors select-none",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
          "disabled:opacity-50 disabled:shadow-none",
          BUTTON_VARIANTS[variant],
          BUTTON_SIZES[size],
          shape === "pill" ? "rounded-full" : BUTTON_ROUNDING[size],
          fullWidth && "w-full",
          className,
        )}
        {...props}
      />
    );
  },
);

type BadgeTone =
  | "brand"
  | "complement"
  | "focus"
  | "danger"
  | "extra"
  | "neutral";

const BADGE_TONES: Record<BadgeTone, string> = {
  brand: "border-brand/30 bg-brand-soft text-brand",
  complement: "border-complement/30 bg-complement-soft text-complement",
  focus: "border-focus/40 bg-focus-soft text-ink",
  danger: "border-wicket/35 bg-wicket-soft text-wicket",
  extra: "border-extra/35 bg-extra-soft text-ink",
  neutral: "border-line bg-surface-inset text-ink-muted",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "w-full rounded-xl border border-line bg-surface-inset px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-dim transition-colors",
        "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
        "disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
});

const AVATAR_SIZES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
} as const;

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold uppercase select-none",
        AVATAR_SIZES[size],
        avatarBgClass(name),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function SectionHeader({
  title,
  titleId,
  meta,
  icon,
}: {
  title: string;
  titleId?: string;
  meta?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {icon && (
          <span className="inline-flex shrink-0 items-center text-brand">
            {icon}
          </span>
        )}
        <h2
          id={titleId}
          className="truncate text-sm font-bold tracking-tight text-ink"
        >
          {title}
        </h2>
      </div>
      {meta !== undefined && (
        <div className="shrink-0 text-xs font-medium text-ink-dim tabular">
          {meta}
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  text,
}: {
  icon?: ReactNode;
  text: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface-inset/60 px-4 py-7 text-center text-xs text-ink-dim">
      {icon && <span className="text-ink-dim">{icon}</span>}
      <p>{text}</p>
    </div>
  );
}

const STATUS_TONES = {
  ok: "text-success",
  error: "text-wicket",
  muted: "text-ink-muted",
} as const;

export function StatusNote({
  message,
  tone = "muted",
  className,
}: {
  message: string;
  tone?: "ok" | "error" | "muted";
  className?: string;
}) {
  if (!message) return null;
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className={cn("text-xs font-medium", STATUS_TONES[tone], className)}
    >
      {message}
    </p>
  );
}

export function BallChip({
  label,
  kind,
  size = "md",
  animated = false,
}: {
  label: string;
  kind: OutcomeKind;
  size?: "sm" | "md";
  animated?: boolean;
}) {
  const classes = cn(
    "inline-flex shrink-0 items-center justify-center border font-extrabold leading-none tabular select-none",
    size === "sm"
      ? "h-6 min-w-6 rounded-md px-1 text-[11px]"
      : "h-8 min-w-8 rounded-lg px-1.5 text-xs",
    outcomeChipClass(kind),
  );

  if (animated) {
    return (
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 460, damping: 24 }}
        className={classes}
      >
        {label}
      </motion.span>
    );
  }

  return <span className={classes}>{label}</span>;
}

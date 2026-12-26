import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { User } from "../types";
import { api } from "../lib/api";
import { cn } from "../lib/utils";
import { Button, Input, StatusNote } from "./ui/primitives";

type AuthMode = "login" | "signup";

export interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAuthenticated: (token: string, user: User) => void;
}

const AUTH_TABS: { value: AuthMode; label: string }[] = [
  { value: "login", label: "Log in" },
  { value: "signup", label: "Sign up" },
];

export function AuthDialog({ open, onOpenChange, onAuthenticated }: AuthDialogProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
      setPassword("");
    }
    onOpenChange(nextOpen);
  }

  function handleModeChange(next: string) {
    if (next === "login" || next === "signup") {
      setMode(next);
      setError(null);
      setPassword("");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;

    const trimmedName = name.trim();
    if (mode === "signup" && !trimmedName) {
      setError("Please enter a display name.");
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setError(null);

    try {
      const payload =
        mode === "signup"
          ? { name: trimmedName, email: email.trim(), password }
          : { email: email.trim(), password };
      const data = await api<{ token: string; user: User }>(`/auth/${mode}`, payload);
      setName("");
      setEmail("");
      setPassword("");
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  const isSignup = mode === "signup";

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-50 bg-canvas/75 backdrop-blur-md"
              />
            </Dialog.Overlay>

            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <Dialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, y: 18, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-line-strong bg-surface-strong p-6 text-ink shadow-card focus:outline-none"
                >
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div>
                      <Dialog.Title className="text-xl font-bold tracking-tight text-ink">
                        {isSignup ? "Join Krikbuzz Live" : "Welcome back"}
                      </Dialog.Title>
                      <Dialog.Description className="mt-1 text-sm text-ink-muted">
                        {isSignup
                          ? "Create a fan account to predict overs, chat, and ask stats."
                          : "Log in to track your predictions and join the live stands."}
                      </Dialog.Description>
                    </div>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close dialog"
                        className="rounded-xl border border-line p-1.5 text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <Tabs.Root value={mode} onValueChange={handleModeChange}>
                    <Tabs.List
                      aria-label="Authentication mode"
                      className="mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface-inset p-1"
                    >
                      {AUTH_TABS.map((tab) => {
                        const active = mode === tab.value;
                        return (
                          <Tabs.Trigger
                            key={tab.value}
                            value={tab.value}
                            className={cn(
                              "relative rounded-xl py-2 text-sm font-semibold transition-colors",
                              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
                              active ? "text-ink" : "text-ink-muted hover:text-ink",
                            )}
                          >
                            {active && (
                              <motion.span
                                layoutId="auth-tab-pill"
                                transition={{ type: "spring", stiffness: 460, damping: 34 }}
                                className="absolute inset-0 rounded-xl border border-brand/40 bg-brand-soft"
                                aria-hidden="true"
                              />
                            )}
                            <span className="relative z-10">{tab.label}</span>
                          </Tabs.Trigger>
                        );
                      })}
                    </Tabs.List>

                    <Tabs.Content value={mode} forceMount className="focus:outline-none">
                      <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-3.5">
                      {isSignup && (
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="auth-name"
                            className="text-xs font-semibold uppercase tracking-wide text-ink-muted"
                          >
                            Display name
                          </label>
                          <Input
                            id="auth-name"
                            name="name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="ViratFan99"
                            autoComplete="nickname"
                            maxLength={40}
                            required
                          />
                        </div>
                      )}

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="auth-email"
                          className="text-xs font-semibold uppercase tracking-wide text-ink-muted"
                        >
                          Email
                        </label>
                        <Input
                          id="auth-email"
                          name="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          autoComplete="email"
                          maxLength={200}
                          required
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="auth-password"
                          className="text-xs font-semibold uppercase tracking-wide text-ink-muted"
                        >
                          Password
                        </label>
                        <Input
                          id="auth-password"
                          name="password"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={isSignup ? "8+ characters" : "Enter your password"}
                          autoComplete={isSignup ? "new-password" : "current-password"}
                          maxLength={200}
                          minLength={isSignup ? 8 : undefined}
                          required
                        />
                      </div>

                      {error && <StatusNote tone="error" message={error} />}

                      <Button
                        type="submit"
                        variant={isSignup ? "complement" : "primary"}
                        fullWidth
                        disabled={pending}
                        className="mt-1"
                      >
                        {pending
                          ? isSignup
                            ? "Creating account…"
                            : "Logging in…"
                          : isSignup
                            ? "Create account"
                            : "Log in"}
                      </Button>
                      </form>
                    </Tabs.Content>
                    <Tabs.Content
                      value={isSignup ? "login" : "signup"}
                      forceMount
                      hidden
                    />
                  </Tabs.Root>
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

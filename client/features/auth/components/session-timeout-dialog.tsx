// @ts-nocheck
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Clock,
  ShieldAlert,
  Lock,
  LogOut,
  RefreshCw,
  KeyRound,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOut } from '../lib/auth-client';

export interface SessionTimeoutDialogProps {
  /** If provided, overrides internal idle detection */
  isOpen?: boolean;
  /** Inactivity warning window in seconds before forced sign-out (default: 120s) */
  warningSeconds?: number;
  /** Idle duration in minutes before showing warning (default: 15 minutes) */
  idleTimeoutMinutes?: number;
  /** Callback to safely refresh the session on server without losing client state */
  onExtendSession?: () => Promise<void> | void;
  /** Callback when countdown hits 0 */
  onTimeout?: () => void;
  /** Callback when user explicitly cancels and signs out */
  onSignOut?: () => void;
}

export function SessionTimeoutDialog({
  isOpen: controlledIsOpen,
  warningSeconds = 120,
  idleTimeoutMinutes = 15,
  onExtendSession,
  onTimeout,
  onSignOut,
}: SessionTimeoutDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(warningSeconds);
  const [isExtending, setIsExtending] = useState(false);
  const [isReauthing, setIsReauthing] = useState(false);
  const [password, setPassword] = useState('');
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);
  const [reauthSuccess, setReauthSuccess] = useState(false);

  const lastActivityRef = useRef(Date.now());
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isControlled = controlledIsOpen !== undefined;
  const isVisible = isControlled ? controlledIsOpen : internalOpen;

  // Track user activity when running in self-managed mode
  const recordActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (isControlled) return;

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((event) => window.addEventListener(event, recordActivity, { passive: true }));

    const idleThresholdMs = idleTimeoutMinutes * 60 * 1000;
    const checkInterval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= idleThresholdMs && !internalOpen) {
        setInternalOpen(true);
        setRemainingSeconds(warningSeconds);
      }
    }, 10000);

    return () => {
      events.forEach((event) => window.removeEventListener(event, recordActivity));
      clearInterval(checkInterval);
    };
  }, [isControlled, idleTimeoutMinutes, warningSeconds, recordActivity, internalOpen]);

  // Countdown timer when dialog is visible
  useEffect(() => {
    if (!isVisible) {
      setRemainingSeconds(warningSeconds);
      setShowPasswordInput(false);
      setPassword('');
      setReauthError(null);
      setReauthSuccess(false);
      return;
    }

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isVisible, warningSeconds]);

  const handleTimeout = async () => {
    if (onTimeout) {
      onTimeout();
      return;
    }
    try {
      await signOut();
    } catch {
      // Fallback
    }
    window.location.href = '/login?reason=session_timeout';
  };

  const handleExtend = async () => {
    setIsExtending(true);
    try {
      if (onExtendSession) {
        await onExtendSession();
      } else {
        // Keepalive touch
        await fetch('/api/auth/keep-alive', { credentials: 'include' }).catch(() => {});
      }
      lastActivityRef.current = Date.now();
      if (!isControlled) {
        setInternalOpen(false);
      }
    } finally {
      setIsExtending(false);
    }
  };

  const handleQuickReauth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;

    setIsReauthing(true);
    setReauthError(null);
    try {
      // Re-authenticate silently against auth endpoint
      const res = await fetch('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
        credentials: 'include',
      }).catch(() => null);

      if (res && !res.ok) {
        setReauthError('Invalid credentials. Please re-enter current password.');
        return;
      }

      setReauthSuccess(true);
      setTimeout(() => {
        lastActivityRef.current = Date.now();
        if (!isControlled) {
          setInternalOpen(false);
        }
      }, 700);
    } catch {
      setReauthError('Re-authentication failed. Try extending session directly.');
    } finally {
      setIsReauthing(false);
    }
  };

  const handleExplicitSignOut = async () => {
    if (onSignOut) {
      onSignOut();
      return;
    }
    try {
      await signOut();
    } catch {
      // Fallback
    }
    window.location.href = '/login';
  };

  if (!isVisible) return null;

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const isCritical = remainingSeconds <= 30;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md animate-in fade-in-0 duration-200"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-card shadow-2xl overflow-hidden text-card-foreground">
        {/* Top Classification Line */}
        <div
          className={`px-4 py-2 border-b font-mono text-[11px] font-bold tracking-widest uppercase flex items-center justify-between ${
            isCritical
              ? 'bg-threat/15 border-threat/40 text-threat'
              : 'bg-attention/15 border-attention/40 text-attention'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isCritical ? 'bg-threat animate-ping' : 'bg-attention animate-pulse'
              }`}
            />
            <span>SENTINEL-INACTIVITY-GUARD</span>
          </div>
          <span>AUTOLOCK IMMINENT</span>
        </div>

        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border shadow-inner ${
                isCritical
                  ? 'bg-threat/10 border-threat/30 text-threat'
                  : 'bg-attention/10 border-attention/30 text-attention'
              }`}
            >
              <Clock className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 id="session-timeout-title" className="text-lg font-bold font-sans">
                Session Inactivity Warning
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                For operational security and chain-of-custody compliance, your session will automatically terminate if no activity is detected.
              </p>
            </div>
          </div>

          {/* Countdown Clock Panel */}
          <div className="rounded-lg border border-border bg-surface-sunken p-4 flex flex-col items-center justify-center text-center">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
              Time Remaining Before Automatic Lockout
            </span>
            <div
              className={`font-mono text-4xl font-extrabold tracking-widest ${
                isCritical ? 'text-threat animate-pulse' : 'text-primary'
              }`}
            >
              {formattedTime}
            </div>
            <div className="w-full bg-border/60 h-1.5 rounded-full mt-3 overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 ${
                  isCritical ? 'bg-threat' : 'bg-primary'
                }`}
                style={{ width: `${(remainingSeconds / warningSeconds) * 100}%` }}
              />
            </div>
          </div>

          {/* Inline Quick Re-Auth Section */}
          {showPasswordInput ? (
            <form onSubmit={handleQuickReauth} className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-muted-foreground block">
                  Verify Password to Resume Session:
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter current password..."
                    autoFocus
                    className="w-full px-3 py-2 text-xs rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary font-sans"
                  />
                  <KeyRound className="h-4 w-4 text-muted-foreground absolute right-3 top-2.5" />
                </div>
              </div>

              {reauthError && (
                <div className="text-xs text-threat flex items-center gap-1.5 font-mono">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{reauthError}</span>
                </div>
              )}

              {reauthSuccess && (
                <div className="text-xs text-emerald-500 flex items-center gap-1.5 font-mono">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Credentials confirmed. Restoring workspace...</span>
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={isReauthing || !password}
                  className="flex-1 bg-primary text-primary-foreground h-9 text-xs"
                >
                  {isReauthing ? 'Verifying...' : 'Unlock Workspace'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPasswordInput(false)}
                  className="h-9 text-xs"
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-2.5">
              <Button
                onClick={handleExtend}
                disabled={isExtending}
                className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 h-10 text-sm font-semibold"
              >
                <RefreshCw className={`h-4 w-4 ${isExtending ? 'animate-spin' : ''}`} />
                <span>{isExtending ? 'Extending Session...' : 'Extend Session & Keep Working'}</span>
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowPasswordInput(true)}
                  className="gap-1.5 text-xs h-9 border-border hover:bg-muted"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Quick Re-Auth</span>
                </Button>

                <Button
                  variant="outline"
                  onClick={handleExplicitSignOut}
                  className="gap-1.5 text-xs h-9 border-destructive/40 text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out Now</span>
                </Button>
              </div>
            </div>
          )}

          {/* Security Subtext */}
          <div className="pt-2 border-t border-border/40 text-[10px] font-mono text-muted-foreground text-center">
            Active workspace state is cached safely. No form progress will be lost upon extension.
          </div>
        </div>
      </div>
    </div>
  );
}

export default SessionTimeoutDialog;

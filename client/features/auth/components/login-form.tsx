"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { signIn } from "../lib/auth-client";
import { authRoutes } from "../lib/auth-routes";
import { DevLoginPanel } from "./dev-login-panel";

function GoogleIcon({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={cn("size-4", className)}
        >
            <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
            />
            <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
            />
            <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
            />
            <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
            />
        </svg>
    );
}

type GoogleState = "checking" | "ready" | "not-set-up" | "unreachable";

/** Offers Google only where it has been set up: a button that cannot work is worse than none. */
function useGoogleState(): GoogleState {
    const [state, setState] = useState<GoogleState>("checking");

    useEffect(() => {
        let cancelled = false;
        fetch("/api/auth/sign-in-methods")
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
            .then((body: { google?: boolean }) => {
                if (!cancelled) setState(body.google ? "ready" : "not-set-up");
            })
            .catch(() => {
                if (!cancelled) setState("unreachable");
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return state;
}

export function LoginForm({ className, ...props }: React.ComponentProps<"div">) {
    const searchParams = useSearchParams();
    const google = useGoogleState();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Only a path on this site: the value comes from the address bar.
    const asked = searchParams.get("callbackUrl") ?? "";
    // "//host" and "/\\host" leave the site, also with a tab or newline in between.
    const callbackUrl = /^\/(?![\/\\\t\n\r])/.test(asked) ? asked : authRoutes.dashboard;
    const sessionEnded = searchParams.has("expired");

    async function handleGoogleSignIn() {
        setIsLoading(true);
        setError(null);

        const { data, error } = await signIn.social({ provider: "google", callbackURL: callbackUrl });

        if (error) {
            setError(error.message ?? "Sign-in did not work. Try again.");
            setIsLoading(false);
            return;
        }

        if (data?.url && data.redirect) {
            window.location.href = data.url;
            return;
        }

        setIsLoading(false);
    }

    return (
        <div className={cn("flex flex-col gap-6", className)} {...props}>
            <header className="space-y-2">
                <Link href="/" className="text-sm font-semibold text-primary">
                    CrimeNet
                </Link>
                <h1 className="text-2xl font-semibold">Sign in</h1>
                <p className="text-sm text-muted-foreground">
                    Access is by invitation. Your role and your case assignments decide what you can open.
                </p>
            </header>

            {sessionEnded && (
                <p role="status" className="border-l-2 border-attention pl-3 text-sm">
                    Your session ended. Sign in again to carry on.
                </p>
            )}
            {google === "checking" && (
                <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner /> Checking how you can sign in…
                </p>
            )}
            {google === "ready" && (
                <Button type="button" className="w-full" disabled={isLoading} onClick={() => void handleGoogleSignIn()}>
                    {isLoading ? <Spinner /> : <GoogleIcon className="rounded-sm bg-white p-px" />}
                    Continue with Google
                </Button>
            )}
            {google === "not-set-up" && (
                <p className="border-l-2 border-attention pl-3 text-sm">
                    Google sign-in is not set up on this installation. Whoever runs it has to add the Google client
                    id and secret.
                </p>
            )}
            {google === "unreachable" && (
                <p role="alert" className="border-l-2 border-threat pl-3 text-sm">
                    The server could not be reached. Reload the page to try again.
                </p>
            )}
            {error && (
                <p role="alert" className="border-l-2 border-threat pl-3 text-sm">
                    {error}
                </p>
            )}

            {/* Full navigation so the server sees the new session cookie. */}
            <DevLoginPanel onSignedIn={() => window.location.assign(callbackUrl)} />
        </div>
    );
}

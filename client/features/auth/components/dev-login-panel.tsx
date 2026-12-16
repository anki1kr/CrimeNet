"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface DevAccount {
    role: string;
    name: string;
}

/** Sample accounts for a local stack. The server answers 404 unless AUTH_DEV_LOGIN is on. */
export function DevLoginPanel({ onSignedIn }: { onSignedIn: () => void }) {
    const [accounts, setAccounts] = useState<DevAccount[]>([]);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        fetch("/api/auth/dev/accounts")
            .then((res) => (res.ok ? res.json() : null))
            .then((body: { accounts?: DevAccount[] } | null) => {
                if (!cancelled) setAccounts(body?.accounts ?? []);
            })
            .catch(() => undefined); // no panel is the right answer when the API is unreachable
        return () => {
            cancelled = true;
        };
    }, []);

    async function signIn(role: string) {
        setBusy(role);
        setError(null);
        try {
            const res = await fetch("/api/auth/dev/sign-in", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ role }),
            });
            if (res.ok) return onSignedIn();
            const body = (await res.json().catch(() => null)) as { message?: string } | null;
            setError(body?.message ?? `Sign-in failed (${res.status}).`);
        } catch {
            setError("The server could not be reached.");
        }
        setBusy(null);
    }

    if (accounts.length === 0) return null;

    return (
        <section aria-label="Sample accounts" className="flex flex-col gap-2 rounded-lg border p-4">
            <h2 className="text-sm font-medium">Sample accounts (local use only)</h2>
            <div className="grid grid-cols-2 gap-2">
                {accounts.map((account) => (
                    <Button
                        key={account.role}
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy !== null}
                        onClick={() => void signIn(account.role)}
                    >
                        {account.name}
                    </Button>
                ))}
            </div>
            {error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : null}
        </section>
    );
}

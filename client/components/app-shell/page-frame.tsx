import type { ReactNode } from 'react';

/** The heading and width every top-level screen shares. */
export function PageFrame({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="max-w-[70ch] text-sm text-muted-foreground">{description}</p>
      </header>
      {children}
    </div>
  );
}

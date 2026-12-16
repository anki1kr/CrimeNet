import Link from 'next/link';
import type { DashboardSummary } from '../api/use-dashboard-summary';

const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });
const moment = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

/** "ACTIVE_INVESTIGATION" is how it is stored, not how it is said. */
export const inWords = (value: string) => {
    const lower = value.toLowerCase().replaceAll('_', ' ');
    return lower.charAt(0).toUpperCase() + lower.slice(1);
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="space-y-2">
            <h2 className="border-b pb-1 text-base font-semibold">{title}</h2>
            {children}
        </section>
    );
}

function Figures({ rows }: { rows: Array<[string, number]> }) {
    return (
        <dl className="divide-y text-sm">
            {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-1.5">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-semibold tabular-nums">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

const quiet = 'text-sm text-muted-foreground';

export function HomeScreen({ summary }: { summary: DashboardSummary }) {
    const { cases, files, toDecide, myRequests, security, accounts } = summary;
    return (
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <header className="lg:col-span-2">
                <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
                <p className={quiet}>
                    Signed in as {inWords(summary.role).toLowerCase()}. Counted {moment.format(new Date(summary.generatedAt))}.
                </p>
            </header>

            <div className="space-y-8">
                {toDecide && toDecide.length > 0 && (
                    <Section title={`Waiting for your decision (${toDecide.length})`}>
                        <ul className="divide-y">
                            {toDecide.map((request) => (
                                <li key={request.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                                    <span>
                                        <strong>{request.requester}</strong> asks for access for case {request.caseNumber}
                                        <span className="block text-muted-foreground">
                                            {inWords(request.purpose)}, {inWords(request.urgency).toLowerCase()}
                                        </span>
                                    </span>
                                    <span className={quiet}>Decide by {moment.format(new Date(request.dueAt))}</span>
                                </li>
                            ))}
                        </ul>
                    </Section>
                )}

                {cases && (
                    <Section title={`Open cases (${cases.open})`}>
                        {cases.items.length === 0 ? (
                            <p className={quiet}>No open case is assigned to you. <Link href="/cases" className="text-primary underline">See all your cases</Link>.</p>
                        ) : (
                            <>
                                <ul className="divide-y">
                                    {cases.items.map((item) => (
                                        <li key={item.id}>
                                            <Link href={`/cases/${item.id}`} className="flex flex-wrap items-baseline justify-between gap-2 py-2 hover:bg-muted">
                                                <span>
                                                    <span className="font-mono text-sm font-semibold">{item.number}</span>
                                                    <span className="ml-3 text-sm">{inWords(item.offence)}</span>
                                                    <span className="block text-xs text-muted-foreground">{item.station}</span>
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    {item.files === 1 ? '1 file' : `${item.files} files`}, changed {date.format(new Date(item.updatedAt))}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                                {cases.open > cases.items.length && (
                                    <Link href="/cases" className="text-sm text-primary underline">All {cases.open} open cases</Link>
                                )}
                            </>
                        )}
                    </Section>
                )}

                {security && (
                    <Section title="Security">
                        {security.openAlerts.length === 0 && <p className={quiet}>No alert is open.</p>}
                        <Figures
                            rows={[
                                ...security.openAlerts.map((a): [string, number] => [`${inWords(a.severity)} alerts open`, a.count]),
                                ['Tripwire hits recorded', security.tripwireHits],
                                ['Uses of emergency access', security.emergencyAccess],
                            ]}
                        />
                        <Link href="/admin/audit-log" className="text-sm text-primary underline">Open the audit log</Link>
                    </Section>
                )}

                {accounts && (
                    <Section title="Accounts">
                        <Figures
                            rows={[
                                ['People with an account', accounts.users],
                                ['Invitations not yet accepted', accounts.pendingInvites],
                                ['With two-step verification on', accounts.withTwoStep],
                            ]}
                        />
                    </Section>
                )}
            </div>

            <aside className="space-y-8">
                {files && (
                    <Section title="Files in your cases">
                        {files.failed + files.needsReview + files.processing === 0 ? (
                            <p className={quiet}>Nothing is waiting or has failed.</p>
                        ) : (
                            <Figures
                                rows={[
                                    ['Could not be read', files.failed],
                                    ['Need your check', files.needsReview],
                                    ['Being read now', files.processing],
                                ]}
                            />
                        )}
                    </Section>
                )}

                {myRequests && myRequests.length > 0 && (
                    <Section title="Your open requests">
                        <ul className="divide-y text-sm">
                            {myRequests.map((request) => (
                                <li key={request.id} className="py-2">
                                    Case {request.caseNumber}: {inWords(request.status).toLowerCase()}
                                    <span className="block text-xs text-muted-foreground">Answer due {moment.format(new Date(request.dueAt))}</span>
                                </li>
                            ))}
                        </ul>
                    </Section>
                )}
            </aside>
        </div>
    );
}

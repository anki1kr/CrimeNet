import Link from 'next/link';
import { FileWarning, FolderOpen, Gavel, ShieldAlert } from 'lucide-react';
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
        <section className="space-y-3 rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold">{title}</h2>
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

function Kpi({ icon, value, label, colour }: { icon: React.ReactNode; value: number; label: string; colour: string }) {
    return (
        <div className="flex items-center gap-4 rounded-xl border bg-card p-4 shadow-sm" style={{ boxShadow: `inset 0 3px 0 ${colour}` }}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ background: `${colour}22`, color: colour }}>
                {icon}
            </span>
            <span>
                <span className="block text-3xl font-semibold leading-none tabular-nums">{value}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{label}</span>
            </span>
        </div>
    );
}

/** Reads, checks and failures as one bar, so a bad day shows before any number is read. */
function FileBar({ failed, needsReview, processing }: { failed: number; needsReview: number; processing: number }) {
    const total = failed + needsReview + processing;
    const part = (n: number) => `${(n / total) * 100}%`;
    return (
        <div role="img" aria-label={`${failed} could not be read, ${needsReview} need a check, ${processing} being read`} className="flex h-2.5 overflow-hidden rounded-full bg-muted">
            <span style={{ width: part(failed), background: '#EF4444' }} />
            <span style={{ width: part(needsReview), background: '#F59E0B' }} />
            <span style={{ width: part(processing), background: '#38BDF8' }} />
        </div>
    );
}

export function HomeScreen({ summary }: { summary: DashboardSummary }) {
    const { cases, files, toDecide, myRequests, security, accounts } = summary;
    return (
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <header className="space-y-4 lg:col-span-2">
                <div className="rounded-2xl bg-gradient-to-br from-[#0B1330] via-[#14214A] to-[#1D2F66] px-6 py-6 text-white shadow-sm">
                    <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
                    <p className="mt-1 text-sm text-[#B8C4E6]">
                        Signed in as {inWords(summary.role).toLowerCase()}. Counted {moment.format(new Date(summary.generatedAt))}.
                    </p>
                </div>
                {(cases || files || (toDecide && toDecide.length > 0) || security) && (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {cases && <Kpi icon={<FolderOpen className="h-5 w-5" />} value={cases.open} label="Cases open" colour="#6366F1" />}
                        {files && (
                            <Kpi
                                icon={<FileWarning className="h-5 w-5" />}
                                value={files.failed + files.needsReview + files.processing}
                                label="Files needing attention"
                                colour="#F59E0B"
                            />
                        )}
                        {toDecide && toDecide.length > 0 && <Kpi icon={<Gavel className="h-5 w-5" />} value={toDecide.length} label="Waiting for your decision" colour="#10B981" />}
                        {security && (
                            <Kpi
                                icon={<ShieldAlert className="h-5 w-5" />}
                                value={security.openAlerts.reduce((sum, a) => sum + a.count, 0)}
                                label="Alerts open"
                                colour="#EF4444"
                            />
                        )}
                    </div>
                )}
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
                                <ul className="grid gap-3 sm:grid-cols-2">
                                    {cases.items.map((item) => (
                                        <li key={item.id}>
                                            <Link
                                                href={`/cases/${item.id}`}
                                                className="block h-full rounded-lg border bg-background p-4 transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
                                            >
                                                <span className="flex items-start justify-between gap-2">
                                                    <span className="font-mono text-sm font-semibold">{item.number}</span>
                                                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                                        {item.files === 1 ? '1 file' : `${item.files} files`}
                                                    </span>
                                                </span>
                                                <span className="mt-2 block text-sm font-medium">{inWords(item.offence)}</span>
                                                <span className="block truncate text-xs text-muted-foreground">{item.station}</span>
                                                <span className="mt-3 block text-xs text-muted-foreground">Changed {date.format(new Date(item.updatedAt))}</span>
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
                            <>
                            <FileBar failed={files.failed} needsReview={files.needsReview} processing={files.processing} />
                            <Figures
                                rows={[
                                    ['Could not be read', files.failed],
                                    ['Need your check', files.needsReview],
                                    ['Being read now', files.processing],
                                ]}
                            />
                            </>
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

"use client";

import { useDashboardSummary } from '@/features/dashboard/api/use-dashboard-summary';
import { HomeScreen } from '@/features/dashboard/components/home-screen';

export default function HomePage() {
    const { data, isPending, error, refetch } = useDashboardSummary();

    if (isPending) return <p role="status">Loading your home screen...</p>;
    if (error || !data) {
        return (
            <div role="alert" className="space-y-2">
                <p className="text-destructive">Your home screen could not be loaded.</p>
                <button type="button" className="underline" onClick={() => void refetch()}>Try again</button>
            </div>
        );
    }
    return <HomeScreen summary={data} />;
}

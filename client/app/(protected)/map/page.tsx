import { MapView } from '@/features/map/components/map-view';
import { getSession } from '@/features/auth/lib/auth-server';

export default async function MapPage() {
  // Page is protected by edge middleware, but session fetching ensures layout is correct
  await getSession();

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] flex-col gap-4 p-4 md:-m-6 md:p-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Map</h1>
        <p className="text-sm text-muted-foreground">Where the incidents recorded in your cases happened.</p>
      </header>

      <div className="flex-1 min-h-[500px]">
        <MapView />
      </div>
    </div>
  );
}

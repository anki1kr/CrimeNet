import { MapView } from '@/features/map/components/map-view';
import { getSession } from '@/features/auth/lib/auth-server';

export default async function MapPage() {
  // Page is protected by edge middleware, but session fetching ensures layout is correct
  await getSession();

  return (
    <div className="flex flex-col h-[calc(100vh-theme(spacing.16))] gap-4 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Geospatial Risk Map</h2>
          <p className="text-muted-foreground">
            H3 zone-based risk analysis and offense density.
          </p>
        </div>
      </div>
      
      <div className="flex-1 min-h-[500px]">
        <MapView />
      </div>
    </div>
  );
}

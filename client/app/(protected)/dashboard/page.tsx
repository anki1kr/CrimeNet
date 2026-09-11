import { requireAuth, SignOutButton } from "@/features/auth";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { UserCircle } from "lucide-react";

export default async function DashboardPage() {
    const session = await requireAuth();

    return (
        <div className="min-h-screen bg-background">
            {/* Minimalist Top Nav */}
            <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="container mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-lg">
                        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
                            CN
                        </div>
                        CrimeNet
                    </div>
                    
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground hidden sm:flex">
                            <UserCircle className="w-4 h-4" />
                            {session.user.name}
                        </div>
                        <SignOutButton />
                    </div>
                </div>
            </header>

            {/* Dashboard Content */}
            <main className="container mx-auto px-4 sm:px-8 py-8 md:py-12">
                <DashboardView />
            </main>
        </div>
    );
}

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/features/core/components/theme-toggle";
import { signOut, useSession } from "@/features/auth/lib/auth-client";
import { usePermissions } from "@/lib/hooks/use-can";
import { GoTo } from "./go-to";
import { adminItems, oversightItems, workItems, type NavItem } from "./nav-items";

function NavGroup({ label, items }: { label: string; items: NavItem[] }) {
    const pathname = usePathname();
    const { data } = usePermissions();
    const permissions: { resource: string; action: string }[] = Array.isArray(data) ? data : [];
    const visible = items.filter((item) => !item.resource || permissions.some((p) => p.resource === item.resource));

    if (visible.length === 0) return null;

    return (
        <SidebarGroup>
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarGroupContent>
                <SidebarMenu>
                    {visible.map((item) => (
                        <SidebarMenuItem key={item.href}>
                            <SidebarMenuButton
                                render={<Link href={item.href} />}
                                isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                            >
                                <item.icon className="h-4 w-4" />
                                <span>{item.title}</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    ))}
                </SidebarMenu>
            </SidebarGroupContent>
        </SidebarGroup>
    );
}

/** The one frame around every signed-in page. */
export function AppShell({ children }: { children: ReactNode }) {
    const { data: session } = useSession();
    const user = session?.user as { name?: string; role?: string | null } | undefined;

    return (
        <SidebarProvider>
            <Sidebar>
                <SidebarHeader className="px-4 py-3 text-base font-semibold">CrimeNet</SidebarHeader>
                <SidebarContent>
                    <NavGroup label="Investigation" items={workItems} />
                    <NavGroup label="Oversight" items={oversightItems} />
                    <NavGroup label="Administration" items={adminItems} />
                </SidebarContent>
                <SidebarFooter>
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                onClick={async () => {
                                    await signOut({ fetchOptions: { onSuccess: () => window.location.assign("/login") } });
                                }}
                            >
                                <LogOut className="h-4 w-4" />
                                <span>Sign out</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarFooter>
            </Sidebar>
            <SidebarInset className="min-w-0">
                <header className="flex h-14 items-center justify-between gap-3 border-b px-4">
                    <SidebarTrigger />
                    <div className="flex min-w-0 flex-1 justify-center">
                        <GoTo />
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                        {user?.name ? (
                            <span className="hidden truncate text-sm md:inline">
                                {user.name}
                                {user.role ? <span className="text-muted-foreground"> · {user.role.replaceAll("_", " ").toLowerCase()}</span> : null}
                            </span>
                        ) : null}
                        <ThemeToggle />
                    </div>
                </header>
                <div className="flex-1 overflow-x-auto p-4 md:p-6">{children}</div>
            </SidebarInset>
        </SidebarProvider>
    );
}

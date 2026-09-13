'use client';

import { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Map as MapIcon, Network, Users, Shield, Settings, LogOut } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  SidebarFooter,
} from '@/components/ui/sidebar';
import { CanAccess } from '@/components/rbac/can-access';
import { Resource } from '@/lib/permissions';
import { signOut } from '@/features/auth/lib/auth-client';

const navItems = [
  { title: 'Cases', url: '/cases', icon: FileText, resource: 'case' as Resource },
  { title: 'Graph', url: '/graph', icon: Network, resource: 'graph' as Resource },
  { title: 'Map', url: '/map', icon: MapIcon, resource: 'map' as Resource },
  { title: 'People', url: '/people', icon: Users, resource: 'person' as Resource },
];

const adminItems = [
  { title: 'Users', url: '/admin/users', icon: Settings, resource: 'userManagement' as Resource },
  { title: 'Audit Log', url: '/admin/audit-log', icon: Shield, resource: 'auditLog' as Resource },
];

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <Sidebar>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Application</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item) => (
                    <CanAccess key={item.title} resource={item.resource}>
                      <SidebarMenuItem>
                        <SidebarMenuButton render={<Link href={item.url} />} isActive={pathname.startsWith(item.url)}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </CanAccess>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Administration</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {adminItems.map((item) => (
                    <CanAccess key={item.title} resource={item.resource}>
                      <SidebarMenuItem>
                        <SidebarMenuButton render={<Link href={item.url} />} isActive={pathname.startsWith(item.url)}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </CanAccess>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={async () => {
                    await signOut({ fetchOptions: { onSuccess: () => { window.location.href = '/' } } });
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col bg-background relative overflow-hidden">
          <div className="h-14 flex items-center border-b px-4">
            <SidebarTrigger />
          </div>
          <div className="flex-1 p-6 overflow-y-auto">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}

import { Briefcase, FileKey, Home, IndianRupee, Map as MapIcon, Network, Phone, ScrollText, ShieldCheck, UserCog, Users, Vault } from "lucide-react";

export interface NavItem {
    title: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    /** Permission resource that must be readable; absent means every signed-in user. */
    resource?: string;
}

/** Every href is an existing page (checked by a test). */
export const workItems: NavItem[] = [
    { title: "Home", href: "/home", icon: Home },
    { title: "Cases", href: "/cases", icon: Briefcase, resource: "case" },
    { title: "People", href: "/people", icon: Users, resource: "person" },
    { title: "Link chart", href: "/graph-picker", icon: Network, resource: "graph" },
    { title: "Map", href: "/map", icon: MapIcon, resource: "map" },
    { title: "Phone records", href: "/cdr", icon: Phone, resource: "cdr" },
    { title: "Money trail", href: "/money", icon: IndianRupee, resource: "money" },
    { title: "Verify a file", href: "/verify", icon: ShieldCheck, resource: "evidence" },
];

export const oversightItems: NavItem[] = [
    { title: "Access requests", href: "/approvals", icon: FileKey, resource: "accessRequest" },
    { title: "Audit log", href: "/admin/audit-log", icon: ScrollText, resource: "auditLog" },
    { title: "Ledger", href: "/ledger", icon: Vault, resource: "audit" },
];

export const adminItems: NavItem[] = [
    { title: "Users", href: "/admin/users", icon: UserCog, resource: "userManagement" },
];

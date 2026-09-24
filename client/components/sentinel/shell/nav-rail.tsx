"use client";

import { motion } from "motion/react";
import { FolderKanban, Users, Shield, Database, Activity, Menu, HelpCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavRailProps {
  expanded: boolean;
  onToggle: () => void;
}

const navItems = [
  { icon: FolderKanban, label: "Cases", href: "/cases" },
  { icon: Users, label: "Entities", href: "/people" },
  { icon: Database, label: "Graph", href: "/graph" },
  { icon: Shield, label: "Ledger", href: "/ledger" },
  { icon: Activity, label: "Audit", href: "/audit" },
];

export function NavRail({ expanded, onToggle }: NavRailProps) {
  const pathname = usePathname();

  return (
    <motion.aside
      animate={{ width: expanded ? 240 : 64 }}
      className="h-full bg-surface-sunken border-r border-border flex flex-col items-center py-4 flex-shrink-0 z-20"
    >
      <div className="w-full flex justify-center mb-8 px-2">
        <button 
          onClick={onToggle}
          className="p-2 rounded-md hover:bg-surface-elevated text-foreground transition-colors w-full flex justify-center"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 w-full px-2 flex flex-col space-y-2">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link 
              key={item.href} 
              href={item.href}
              className={`flex items-center space-x-3 p-2 rounded-md transition-all group ${
                isActive 
                  ? "bg-primary/20 text-primary border border-primary/30" 
                  : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground border border-transparent"
              }`}
            >
              <div className="flex-shrink-0 w-8 flex justify-center">
                <item.icon className="w-5 h-5" />
              </div>
              {expanded && (
                <motion.span 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="font-medium text-sm tracking-wide"
                >
                  {item.label}
                </motion.span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="w-full px-2 mt-auto">
        <button className="flex items-center space-x-3 p-2 rounded-md text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-all w-full border border-transparent">
          <div className="flex-shrink-0 w-8 flex justify-center">
            <HelpCircle className="w-5 h-5" />
          </div>
          {expanded && (
            <motion.span className="font-medium text-sm">Shortcuts</motion.span>
          )}
        </button>
      </div>
    </motion.aside>
  );
}

"use client";

import { useState } from "react";
import { Search, Bell, Menu, ShieldAlert } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Command } from "cmdk";
import { useTheme } from "next-themes";
import { ThemeToggle } from "@/features/core/components/theme-toggle";
// A simple command palette for the shell
function GlobalCommandPalette({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full max-w-2xl bg-surface-elevated rounded-xl shadow-2xl surface-highlight border border-border overflow-hidden"
          >
            <Command className="w-full">
              <Command.Input 
                autoFocus 
                placeholder="Jump to case, person, or action..." 
                className="w-full bg-transparent p-4 outline-none border-b border-border text-foreground placeholder:text-muted-foreground font-mono"
              />
              <Command.List className="max-h-[60vh] overflow-y-auto p-2">
                <Command.Empty className="p-4 text-sm text-muted-foreground text-center">No results found.</Command.Empty>
                <Command.Group heading="Quick Actions" className="text-xs text-muted-foreground px-2 py-1 uppercase tracking-wider font-bold">
                  <Command.Item className="px-3 py-2 my-1 rounded-md text-sm text-foreground hover:bg-primary/20 cursor-pointer data-[selected='true']:bg-primary/20 data-[selected='true']:text-primary">
                    Create New Case
                  </Command.Item>
                  <Command.Item className="px-3 py-2 my-1 rounded-md text-sm text-foreground hover:bg-primary/20 cursor-pointer data-[selected='true']:bg-primary/20 data-[selected='true']:text-primary">
                    Request Evidence Upload
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function CommandBar() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  return (
    <>
      <header className="h-14 flex items-center justify-between px-4 border-b border-border bg-surface-sunken">
        <div className="flex items-center space-x-4 flex-1">
          {/* Breadcrumbs Placeholder */}
          <nav className="text-sm text-muted-foreground font-medium hidden md:flex items-center space-x-2">
            <span>CrimeNet</span>
            <span>/</span>
            <span className="text-foreground">Dashboard</span>
          </nav>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setPaletteOpen(true)}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-surface-elevated border border-border text-muted-foreground hover:text-foreground text-sm surface-highlight transition-colors"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">Search...</span>
            <kbd className="hidden sm:inline-block font-mono text-[10px] bg-background px-1.5 py-0.5 rounded border border-border">⌘K</kbd>
          </button>
          
          <button className="relative p-2 rounded-md hover:bg-surface-elevated text-muted-foreground hover:text-foreground transition-colors">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-threat"></span>
          </button>

          <ThemeToggle />
          
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm cursor-pointer surface-highlight">
            OP
          </div>
        </div>
      </header>

      <GlobalCommandPalette open={paletteOpen} setOpen={setPaletteOpen} />
    </>
  );
}

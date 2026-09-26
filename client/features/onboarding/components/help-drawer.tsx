// @ts-nocheck
"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  HelpCircle,
  X,
  Keyboard,
  ShieldAlert,
  Layers,
  Sparkles,
  ExternalLink,
  Lock,
  Eye,
  Download,
  AlertTriangle,
  FileText,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface HelpDrawerProps {
  isOpen?: boolean;
  onClose?: () => void;
  onRestartTour?: () => void;
}

const SHORTCUT_GROUPS = [
  {
    category: "Global Navigation",
    shortcuts: [
      { key: "⌘K / Ctrl+K", action: "Open Global Command Bar & Search" },
      { key: "?", action: "Open Help Drawer & Shortcuts" },
      { key: "⌘P / Ctrl+P", action: "Print / Export Court-Ready Dossier" },
      { key: "⌘B / Ctrl+B", action: "Toggle Sidebar / Navigation Rail" },
      { key: "Esc", action: "Dismiss active modal, drawer, or search" },
    ],
  },
  {
    category: "Investigation & Evidence",
    shortcuts: [
      { key: "J / K", action: "Navigate next / previous item in list" },
      { key: "Space", action: "Quick preview selected evidence (L2 View)" },
      { key: "⌘D", action: "Request L3 Download permission for item" },
      { key: "⌘E", action: "Add evidence item to Access Cart" },
    ],
  },
  {
    category: "Graph & CDR Workspace",
    shortcuts: [
      { key: "+ / -", action: "Zoom into or out of entity network" },
      { key: "R", action: "Reset graph layout & fit view" },
      { key: "T", action: "Toggle time-slider playback" },
      { key: "F", action: "Focus node and expand 1st-degree neighbors" },
    ],
  },
];

const DISCLOSURE_TIERS = [
  {
    level: "L0",
    name: "Blind Hit",
    icon: Search,
    color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    summary: "Discovery without PII leakage",
    description:
      "Indicates matching records exist across police stations. Displays only station name, offence category, and registration year range. Zero suspect names or personal data are exposed.",
    rules: "Permitted across all cross-station queries with valid Preliminary Inquiry.",
  },
  {
    level: "L1",
    name: "Identity Metadata",
    icon: FileText,
    color: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    summary: "Case identification & jurisdiction",
    description:
      "Reveals FIR number, registration police station, and investigating officer rank. Evidence files and sensitive contents remain encrypted.",
    rules: "Requires linked active case justification.",
  },
  {
    level: "L2",
    name: "VIEW Access",
    icon: Eye,
    color: "bg-purple-500/10 text-purple-500 border-purple-500/20",
    summary: "Cryptographically watermarked preview",
    description:
      "Allows in-browser preview of evidence documents, CDR summaries, and photos. Watermarked dynamically with viewing officer's badge number, timestamp (IST), and IP address.",
    rules: "Approved by originating case owner. Strictly time-boxed (≤ 72 hours).",
  },
  {
    level: "L3",
    name: "DOWNLOAD Access",
    icon: Download,
    color: "bg-red-500/10 text-red-500 border-red-500/20",
    summary: "Full decrypted file export",
    description:
      "Permits downloading the raw binary evidence file for forensic lab analysis or judicial submission under Section 65B.",
    rules: "Requires Station Supervisor signoff. Two-approver path enforced for RESTRICTED cases. Time-boxed (≤ 24 hours, quota capped).",
  },
];

export function HelpDrawer({
  isOpen: controlledIsOpen,
  onClose,
  onRestartTour,
}: HelpDrawerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalOpen;

  const handleClose = () => {
    if (controlledIsOpen === undefined) {
      setInternalOpen(false);
    }
    onClose?.();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input or textarea
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setInternalOpen((prev) => !prev);
      } else if (e.key === "Escape" && isOpen) {
        handleClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  const handleRestartTour = () => {
    handleClose();
    if (onRestartTour) {
      onRestartTour();
    } else {
      try {
        localStorage.removeItem("crimenet_first_run_tour_seen_v1");
        window.location.reload();
      } catch {
        // ignore
      }
    }
  };

  return (
    <>
      {/* Floating Quick-Help Launcher button */}
      <button
        onClick={() => setInternalOpen(true)}
        className="no-print fixed bottom-4 right-4 z-40 p-2.5 rounded-full bg-surface-elevated border border-border text-muted-foreground hover:text-foreground hover:border-primary shadow-lg transition-all"
        title="Help & Shortcuts (?)"
        aria-label="Open Help Drawer"
        data-testid="help-drawer-trigger"
      >
        <HelpCircle className="w-5 h-5 text-primary" />
      </button>

      {/* Slide-over Drawer */}
      <AnimatePresence>
        {isOpen && (
          <div 
            data-testid="help-drawer-backdrop"
            className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
            onClick={handleClose}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md md:max-w-lg h-full bg-surface-elevated border-l border-border shadow-2xl flex flex-col overflow-hidden text-foreground"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface-sunken">
                <div className="flex items-center space-x-2.5">
                  <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold">CrimeNet Reference Desk</h2>
                    <p className="text-xs text-muted-foreground">
                      Operational Guide & Shortcuts (Press ? to toggle)
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Close Help Drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Body with Tabs */}
              <div className="flex-1 overflow-y-auto p-6">
                <Tabs defaultValue="shortcuts" className="w-full">
                  <TabsList className="grid w-full grid-cols-2 mb-6">
                    <TabsTrigger value="shortcuts" className="text-xs">
                      <Keyboard className="w-3.5 h-3.5 mr-1.5" />
                      Shortcuts
                    </TabsTrigger>
                    <TabsTrigger value="disclosure" className="text-xs">
                      <Layers className="w-3.5 h-3.5 mr-1.5" />
                      Disclosure Ladder (X1)
                    </TabsTrigger>
                  </TabsList>

                  {/* Keyboard Shortcuts Content */}
                  <TabsContent value="shortcuts" className="space-y-6">
                    {SHORTCUT_GROUPS.map((group) => (
                      <div key={group.category} className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {group.category}
                        </h3>
                        <div className="space-y-1.5">
                          {group.shortcuts.map((sc) => (
                            <div
                              key={sc.key}
                              className="flex items-center justify-between py-1.5 px-2.5 rounded-md bg-surface-sunken border border-border/60 text-xs"
                            >
                              <span className="text-foreground/80">{sc.action}</span>
                              <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-background border border-border text-foreground font-semibold">
                                {sc.key}
                              </kbd>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="pt-4 border-t border-border">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRestartTour}
                        className="w-full text-xs"
                      >
                        <Sparkles className="w-3.5 h-3.5 mr-2 text-primary" />
                        Restart First-Run Tour
                      </Button>
                    </div>
                  </TabsContent>

                  {/* Disclosure Ladder (X1) Content */}
                  <TabsContent value="disclosure" className="space-y-5">
                    <div className="p-3.5 rounded-lg bg-surface-sunken border border-border text-xs leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground block mb-1">
                        Need-to-Know (NTK) Engine Architecture
                      </span>
                      CrimeNet strictly prohibits free-floating search. Cross-case queries are evaluated under an originator-controlled progressive disclosure policy with immutable audit logging.
                    </div>

                    <div className="space-y-3">
                      {DISCLOSURE_TIERS.map((tier) => {
                        const Icon = tier.icon;
                        return (
                          <div
                            key={tier.level}
                            className="p-3.5 rounded-lg bg-surface-sunken/60 border border-border space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold border ${tier.color}`}
                                >
                                  {tier.level}
                                </span>
                                <h4 className="text-xs font-bold text-foreground">
                                  {tier.name}
                                </h4>
                              </div>
                              <span className="text-[11px] text-muted-foreground font-mono">
                                {tier.summary}
                              </span>
                            </div>

                            <p className="text-xs text-muted-foreground">
                              {tier.description}
                            </p>

                            <div className="pt-1 text-[11px] text-foreground/75 font-mono border-t border-border/50">
                              <span className="font-bold text-primary">Rules: </span>
                              {tier.rules}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-3 rounded-lg bg-attention/10 border border-attention/30 text-xs text-foreground/90 space-y-1">
                      <div className="flex items-center space-x-1.5 text-attention font-bold">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Two-Approver Requirement</span>
                      </div>
                      <p className="text-muted-foreground leading-normal text-[11px]">
                        Requests involving <span className="font-mono text-foreground font-bold">RESTRICTED</span> cases or <span className="font-mono text-foreground font-bold">DOWNLOAD</span> permissions require concurrence from two separate supervisory officers.
                      </p>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>

              {/* Drawer Footer */}
              <div className="p-4 bg-surface-sunken border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <span>CrimeNet v0.1 • NTK Protocol</span>
                <span className="font-mono text-[10px]">Asia/Kolkata (IST)</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export default HelpDrawer;

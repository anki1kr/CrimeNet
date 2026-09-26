// @ts-nocheck
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { 
  ShieldCheck, 
  Network, 
  Eye, 
  Command, 
  FileCheck2, 
  ChevronRight, 
  ChevronLeft, 
  X, 
  Check, 
  Sparkles 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface TourStep {
  title: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  highlight: string;
  badge: string;
}

const TOUR_STORAGE_KEY = "crimenet_first_run_tour_seen_v1";

const TOUR_STEPS: TourStep[] = [
  {
    title: "Investigative Intelligence Workspace",
    category: "Case Management",
    icon: ShieldCheck,
    description:
      "CrimeNet unifies case dossiers, FIR filings, forensic evidence, and suspect profiles into a centralized, tamper-evident investigation workspace.",
    highlight: "Strict role-based access control with every query audited in immutable logs.",
    badge: "Core Platform",
  },
  {
    title: "Graph & Telecom CDR Analysis",
    category: "Entity Correlation",
    icon: Network,
    description:
      "Map criminal associations, money flows, and telecom Call Detail Records (CDRs). Utilize time-scrubbers and geo-spatial overlays to spot suspect co-locations.",
    highlight: "All timestamps stored in UTC and rendered in Indian Standard Time (IST, UTC+5:30).",
    badge: "Analysis",
  },
  {
    title: "Need-to-Know & Disclosure Ladder (X1)",
    category: "Data Protection",
    icon: Eye,
    description:
      "Cross-case evidence follows the 4-tier progressive disclosure ladder: L0 (Blind Hit without PII), L1 (Metadata), L2 (Watermarked Preview), and L3 (Decrypted Download).",
    highlight: "Originator-controlled approvals prevent unauthorized evidence leaks.",
    badge: "Security Policy",
  },
  {
    title: "Command Palette & Shortcuts",
    category: "Rapid Navigation",
    icon: Command,
    description:
      "Navigate at the speed of thought. Press ⌘K (Ctrl+K) to search across all dossiers, entities, and actions. Press ? at any time to open the Help Drawer.",
    highlight: "Built for keyboard-first police desk operations.",
    badge: "Productivity",
  },
  {
    title: "Court-Ready Section 65B Export",
    category: "Judicial Standards",
    icon: FileCheck2,
    description:
      "Export case summaries and custody chains formatted for judicial filing under Section 65B of the Indian Evidence Act, with embedded SHA-256 integrity digests.",
    highlight: "Press ⌘P anytime to preview court-ready printable dossiers.",
    badge: "Evidence Law",
  },
];

export interface FirstRunTourProps {
  /** Override to force open the tour modal */
  isOpen?: boolean;
  /** Callback fired when the tour is dismissed or completed */
  onClose?: () => void;
}

export function FirstRunTour({ isOpen: controlledIsOpen, onClose }: FirstRunTourProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const shouldReduceMotion = useReducedMotion();
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  useEffect(() => {
    if (controlledIsOpen !== undefined) {
      return;
    }

    try {
      const seen = localStorage.getItem(TOUR_STORAGE_KEY);
      if (!seen) {
        // Small delay to let page stabilize
        const timer = setTimeout(() => setInternalIsOpen(true), 800);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore local storage errors in sandboxed environments
    }
  }, [controlledIsOpen]);

  const handleDismiss = useCallback(() => {
    setInternalIsOpen(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, "true");
    } catch {
      // ignore
    }
    onClose?.();
  }, [onClose]);

  const handleNext = () => {
    if (currentStep < TOUR_STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      handleDismiss();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleDismiss();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentStep, handleDismiss, handleNext, handlePrev]);

  const step = TOUR_STEPS[currentStep];
  const StepIcon = step.icon;
  const progressPercent = ((currentStep + 1) / TOUR_STEPS.length) * 100;

  return (
    <AnimatePresence>
      {isOpen && (
        <div 
          data-testid="first-run-tour-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative w-full max-w-lg bg-surface-elevated rounded-xl border border-border shadow-2xl overflow-hidden text-foreground"
          >
            {/* Top Progress bar */}
            <div className="h-1.5 w-full bg-surface-sunken">
              <div
                className="h-full bg-primary transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Header bar */}
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-border/50">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-primary animate-pulse" />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CrimeNet Quickstart Tour
                </span>
                <Badge variant="outline" className="text-[10px] py-0 px-1.5 uppercase">
                  {step.badge}
                </Badge>
              </div>
              <button
                onClick={handleDismiss}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors"
                aria-label="Close tour"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-6">
              <div className="flex items-center space-x-4 mb-4">
                <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                  <StepIcon className="w-7 h-7" />
                </div>
                <div>
                  <span className="text-xs font-mono text-primary font-bold uppercase tracking-wider">
                    {step.category}
                  </span>
                  <h3 className="text-lg font-bold text-foreground">
                    {step.title}
                  </h3>
                </div>
              </div>

              <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                {step.description}
              </p>

              <div className="p-3 rounded-lg bg-surface-sunken border border-border/80 text-xs font-medium text-foreground/90 flex items-start space-x-2">
                <span className="font-bold text-primary shrink-0">KEY PROTOCOL:</span>
                <span>{step.highlight}</span>
              </div>
            </div>

            {/* Footer Navigation */}
            <div className="flex items-center justify-between px-6 py-4 bg-surface-sunken border-t border-border">
              <div className="flex items-center space-x-1.5">
                {TOUR_STEPS.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentStep(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === currentStep ? "w-6 bg-primary" : "w-2 bg-muted hover:bg-muted-foreground/50"
                    }`}
                    aria-label={`Go to step ${idx + 1}`}
                  />
                ))}
                <span className="text-xs text-muted-foreground font-mono ml-2">
                  {currentStep + 1}/{TOUR_STEPS.length}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                {currentStep > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handlePrev}
                    className="text-xs h-8"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                    Back
                  </Button>
                )}

                <Button
                  variant="default"
                  size="sm"
                  onClick={handleNext}
                  className="text-xs h-8 px-4"
                >
                  {currentStep === TOUR_STEPS.length - 1 ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1" />
                      Get Started
                    </>
                  ) : (
                    <>
                      Next
                      <ChevronRight className="w-3.5 h-3.5 ml-1" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default FirstRunTour;

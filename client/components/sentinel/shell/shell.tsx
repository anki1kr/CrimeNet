"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { NavRail } from "./nav-rail";
import { CommandBar } from "./command-bar";
import { ClassificationBanner } from "./classification-banner";
import { SandboxRibbon } from "./sandbox-ribbon";
import { usePathname } from "next/navigation";
import { PageTransition } from "@/features/core/components/page-transition";
import { FirstRunTour } from "@/features/onboarding/components/first-run-tour";
import { HelpDrawer } from "@/features/onboarding/components/help-drawer";

export function SentinelShell({ children }: { children: React.ReactNode }) {
  const [isNavExpanded, setIsNavExpanded] = useState(false);
  const pathname = usePathname();
  
  // Example determining highest classification from context/store
  const maxClassification = "SENSITIVE";

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
      {/* Absolute Overlays */}
      <SandboxRibbon />
      
      {/* Top Banner */}
      <ClassificationBanner level={maxClassification} />
      
      <div className="flex flex-1 overflow-hidden">
        {/* Left Nav */}
        <NavRail expanded={isNavExpanded} onToggle={() => setIsNavExpanded(!isNavExpanded)} />
        
        {/* Main Content Area */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <CommandBar />
          
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 relative">
            <AnimatePresence mode="wait">
              <PageTransition key={pathname}>
                {children}
              </PageTransition>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Onboarding & Reference Help Components */}
      <FirstRunTour />
      <HelpDrawer />
    </div>
  );
}

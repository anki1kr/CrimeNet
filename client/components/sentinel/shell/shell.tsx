"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { NavRail } from "./nav-rail";
import { CommandBar } from "./command-bar";
import { ClassificationBanner } from "./classification-banner";
import { SandboxRibbon } from "./sandbox-ribbon";
import { usePathname } from "next/navigation";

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
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.15 }}
                className="h-full"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  );
}

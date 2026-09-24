import React from "react";
import { CheckCircle, AlertTriangle, XCircle, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils"; // Assuming cn is here, standard Next.js setup

export type ProcessingStatus = "queued" | "processing" | "needs_review" | "failed" | "complete";

interface ProcessingRingProps {
  status: ProcessingStatus;
  progress?: number; // 0-100
  className?: string;
  size?: number;
}

export function ProcessingRing({
  status,
  progress = 0,
  className,
  size = 48,
}: ProcessingRingProps) {
  const radius = (size - 4) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;

  const statusConfig = {
    queued: {
      color: "text-muted-foreground",
      icon: Clock,
      ringClass: "stroke-muted",
    },
    processing: {
      color: "text-blue-500",
      icon: Loader2,
      ringClass: "stroke-blue-500 animate-spin-slow",
    },
    needs_review: {
      color: "text-amber-500",
      icon: AlertTriangle,
      ringClass: "stroke-amber-500",
    },
    failed: {
      color: "text-destructive",
      icon: XCircle,
      ringClass: "stroke-destructive",
    },
    complete: {
      color: "text-green-500",
      icon: CheckCircle,
      ringClass: "stroke-green-500",
    },
  };

  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <div
      className={cn("relative flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      {/* Background ring */}
      <svg className="absolute inset-0 transform -rotate-90" width={size} height={size}>
        <circle
          className="stroke-muted opacity-20"
          strokeWidth="4"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        {/* Progress ring */}
        {status === "processing" ? (
          <circle
            className={cn("transition-all duration-300 ease-in-out", config.ringClass)}
            strokeWidth="4"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
          />
        ) : (
          <circle
            className={cn("transition-all duration-300 ease-in-out", config.ringClass)}
            strokeWidth="4"
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
          />
        )}
      </svg>
      
      {/* Center Icon */}
      <div className={cn("relative z-10 flex items-center justify-center", config.color)}>
        <Icon
          size={size * 0.4}
          className={cn({ "animate-spin": status === "processing" })}
        />
      </div>
    </div>
  );
}

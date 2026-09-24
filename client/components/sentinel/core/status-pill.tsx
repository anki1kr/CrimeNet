import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';

export type StatusVariant = 'info' | 'success' | 'warning' | 'error';

export interface StatusPillProps {
  status: StatusVariant;
  label: string;
  className?: string;
}

const variantStyles: Record<StatusVariant, { bg: string, text: string, icon: React.ReactNode }> = {
  info: { bg: 'bg-intelligence/20', text: 'text-intelligence', icon: <Info className="w-3 h-3 mr-1.5" /> },
  success: { bg: 'bg-verified/20', text: 'text-verified', icon: <CheckCircle2 className="w-3 h-3 mr-1.5" /> },
  warning: { bg: 'bg-attention/20', text: 'text-attention', icon: <AlertTriangle className="w-3 h-3 mr-1.5" /> },
  error: { bg: 'bg-threat/20', text: 'text-threat', icon: <XCircle className="w-3 h-3 mr-1.5" /> },
};

export const StatusPill: React.FC<StatusPillProps> = ({ status, label, className = '' }) => {
  const { bg, text, icon } = variantStyles[status] || variantStyles.info;

  return (
    <motion.div 
      whileHover={{ scale: 1.05 }}
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider border border-current/20 ${bg} ${text} ${className}`}
    >
      {icon}
      {label}
    </motion.div>
  );
};

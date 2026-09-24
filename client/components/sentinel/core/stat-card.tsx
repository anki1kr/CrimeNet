import React from 'react';
import { motion } from 'motion/react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { NumberTicker } from '@/features/core/components/number-ticker';

export interface StatCardProps {
  title: string;
  value: string | number;
  trend?: number | { value: number; label?: string; isPositive?: boolean };
  icon?: React.ReactNode;
  data?: { value: number }[];
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, trend, icon, data = [], className = '' }) => {
  const isPositive = typeof trend === 'object' ? (trend.isPositive ?? trend.value >= 0) : (trend !== undefined && trend >= 0);
  const trendDisplay = typeof trend === 'object'
    ? (trend.label ? `${Math.abs(trend.value)} ${trend.label}` : `${Math.abs(trend.value)}%`)
    : (trend !== undefined ? `${Math.abs(trend)}%` : null);
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-background border border-foreground/10 rounded-lg p-4 flex flex-col gap-2 ${className}`}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground/70 uppercase tracking-wider">{title}</h3>
        {icon && <div className="text-foreground/50">{icon}</div>}
      </div>
      <div className="flex items-end justify-between">
        <div className="text-3xl font-bold text-foreground">
          {typeof value === 'number' ? <NumberTicker value={value} /> : value}
        </div>
        {trendDisplay !== null && (
          <div className={`flex items-center text-sm font-medium ${isPositive ? 'text-attention' : 'text-threat'}`}>
            {isPositive ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
            {trendDisplay}
          </div>
        )}
      </div>
      {data.length > 0 && (
        <div className="h-12 w-full mt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <Line 
                type="monotone" 
                dataKey="value" 
                stroke={isPositive ? 'var(--color-attention, #10b981)' : 'var(--color-threat, #ef4444)'} 
                strokeWidth={2} 
                dot={false} 
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </motion.div>
  );
};

import React from 'react';
import { motion } from 'motion/react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown } from 'lucide-react';

export interface StatCardProps {
  title: string;
  value: string | number;
  trend?: number; // percentage
  data?: { value: number }[];
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, trend, data = [], className = '' }) => {
  const isPositive = trend !== undefined && trend >= 0;
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-background border border-foreground/10 rounded-lg p-4 flex flex-col gap-2 ${className}`}
    >
      <h3 className="text-sm font-medium text-foreground/70 uppercase tracking-wider">{title}</h3>
      <div className="flex items-end justify-between">
        <div className="text-3xl font-bold text-foreground">
          {value}
        </div>
        {trend !== undefined && (
          <div className={`flex items-center text-sm font-medium ${isPositive ? 'text-attention' : 'text-threat'}`}>
            {isPositive ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
            {Math.abs(trend)}%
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

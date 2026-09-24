"use client";

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, CartesianGrid, Cell } from 'recharts';

export function ActivityViews() {
  const [activeTab, setActiveTab] = useState('heatmap');

  // Dummy heatmap data representing Hour x Weekday density
  // eslint-disable-next-line react-hooks/purity
  const heatmapData = useMemo(() => Array.from({ length: 7 * 24 }).map((_, i) => ({
    day: i % 7,
    hour: Math.floor(i / 7),
    // eslint-disable-next-line react-hooks/purity
    value: Math.floor(Math.random() * 100),
  })), []);

  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <Card className="col-span-full mt-6">
      <CardHeader>
        <CardTitle>Activity Views</CardTitle>
        <CardDescription>Visualize temporal and contextual activity patterns.</CardDescription>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList>
            <TabsTrigger value="heatmap">Time Heatmap</TabsTrigger>
            <TabsTrigger value="swimlanes">User Swimlanes</TabsTrigger>
            <TabsTrigger value="ledger">Case Access Ledger</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent>
        {activeTab === 'heatmap' && (
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                <XAxis 
                  type="number" 
                  dataKey="hour" 
                  name="Hour" 
                  domain={[0, 23]} 
                  tickCount={24} 
                  stroke="currentColor" 
                  opacity={0.5} 
                />
                <YAxis 
                  type="number" 
                  dataKey="day" 
                  name="Day" 
                  domain={[0, 6]} 
                  tickFormatter={(val) => days[val]} 
                  tickCount={7} 
                  stroke="currentColor" 
                  opacity={0.5}
                />
                <ZAxis type="number" dataKey="value" range={[20, 400]} name="Events" />
                <Tooltip 
                  cursor={{ strokeDasharray: '3 3' }} 
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-background border rounded p-2 text-xs shadow-lg">
                          <p className="font-bold">{days[data.day]} at {data.hour}:00</p>
                          <p>{data.value} events</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Scatter data={heatmapData} fill="#3b82f6">
                  {heatmapData.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fillOpacity={entry.value / 100} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        
        {activeTab === 'swimlanes' && (
          <div className="h-[400px] flex items-center justify-center text-muted-foreground bg-muted/20 rounded-md border border-dashed">
            <p>User swimlane visualization requires specialized timeline layout.</p>
          </div>
        )}

        {activeTab === 'ledger' && (
          <div className="h-[400px] flex items-center justify-center text-muted-foreground bg-muted/20 rounded-md border border-dashed">
            <p>Case access ledger showing explicit assignments and grants.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

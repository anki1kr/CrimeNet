"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ClipboardCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function RandomReviewQueue() {
  return (
    <Card className="col-span-full mt-6">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-primary" />
            Random Review Queue (X3)
          </CardTitle>
          <CardDescription>Assigned samples of high-risk actions awaiting your verdict.</CardDescription>
        </div>
        <Badge variant="secondary">3 Pending</Badge>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border rounded-lg p-4 bg-muted/10 space-y-4">
              <div className="flex justify-between items-start">
                <Badge variant="outline">Sample #{430 + i}</Badge>
                <span className="text-xs text-muted-foreground">2 hours ago</span>
              </div>
              <div>
                <p className="text-sm font-medium">Bulk Export of CDRs</p>
                <p className="text-xs text-muted-foreground font-mono mt-1">User: INS-024 • Case: CS-293</p>
              </div>
              <div className="text-xs bg-background p-2 rounded border">
                Evidence: 400 rows exported matching &quot;TOWER-5&quot;
              </div>
              <div className="flex gap-2">
                <Button className="w-full text-xs" variant="default" size="sm">Review Access</Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

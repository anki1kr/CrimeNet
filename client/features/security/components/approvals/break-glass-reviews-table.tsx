"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Flame } from 'lucide-react';
import { caseLabel } from './format';
import type { BreakGlassReviewData } from './types';

interface BreakGlassReviewsTableProps {
  reviews: BreakGlassReviewData[];
  className?: string;
}

/** Read-only: the server has no route that records a review verdict. */
export function BreakGlassReviewsTable({ reviews, className = '' }: BreakGlassReviewsTableProps) {
  return (
    <Card className={`border-border ${className}`}>
      <CardHeader className="pb-4">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Flame className="w-4 h-4 text-red-500" />
          Break-Glass Emergency Reviews
        </CardTitle>
        <CardDescription className="text-xs">Emergency access bypasses, limited to 4 hours.</CardDescription>
      </CardHeader>

      <CardContent className="p-0">
        <div className="border-t overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40 text-xs">
              <TableRow>
                <TableHead>Officer &amp; Station</TableHead>
                <TableHead>Accessed Case</TableHead>
                <TableHead>Emergency Justification</TableHead>
                <TableHead>Triggered Time</TableHead>
                <TableHead>Expires</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {reviews.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No emergency break-glass incidents recorded.
                  </TableCell>
                </TableRow>
              ) : (
                reviews.map((rev) => (
                  <TableRow key={rev.id}>
                    <TableCell>
                      <div className="font-semibold text-foreground">{rev.officer.name}</div>
                      <div className="text-[11px] text-muted-foreground">{rev.officer.stationName ?? '—'}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold font-mono text-xs">
                        <span>{rev.case.firNumber}</span>
                        <span> / {rev.case.firYear}</span>
                      </div>
                      <Badge variant="outline" className="text-[9px] mt-0.5">
                        {rev.case.classification}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <p className="line-clamp-2 text-foreground/90 italic" title={rev.reason}>
                        &ldquo;{rev.reason}&rdquo;
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{new Date(rev.createdAt).toLocaleString()}</TableCell>
                    <TableCell className="whitespace-nowrap">{new Date(rev.expiresAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Lock, ShoppingCart, ShieldAlert, Send, Trash2, ShieldQuestion, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "@/components/ui/toast";

export interface BlindHitItem {
  id: string;
  stationId: string;
  matchScore: number;
  matchType: string;
  timestamp: string;
}

export interface AccessRequestCartProps {
  items: BlindHitItem[];
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
}

export const AccessRequestCart: React.FC<AccessRequestCartProps> = ({ 
  items, 
  onRemoveItem,
  onClearCart
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(items.map(i => i.id)));
  const [requestMode, setRequestMode] = useState<"VIEW" | "DOWNLOAD">("VIEW");
  const [linkedCaseId, setLinkedCaseId] = useState("");
  const [purposeCode, setPurposeCode] = useState("");
  const [justification, setJustification] = useState("");
  const [urgency, setUrgency] = useState("ROUTINE");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.size === 0) {
      // toast({ title: "No items selected", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        itemIds: Array.from(selectedIds),
        requestMode,
        linkedCaseId,
        purposeCode,
        justification,
        urgency
      };

      const res = await fetch("/api/access/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Failed to submit access request");

      // toast({ title: "Access request submitted successfully", variant: "default" });
      
      // Clear selected items from cart (mocking it by just clearing local selection for now, parent should remove)
      onClearCart();
    } catch (err) {
      console.error(err);
      // toast({ title: "Error submitting request", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full p-4 md:p-6 bg-muted/20">
      
      {/* Cart Items List */}
      <div className="flex-1 flex flex-col min-h-0 bg-background border rounded-lg shadow-sm">
        <div className="p-4 border-b flex items-center justify-between bg-card">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Access Request Cart</h2>
            <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full text-xs font-bold">
              {items.length}
            </span>
          </div>
          {items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={onClearCart} className="text-muted-foreground hover:text-threat">
              <Trash2 className="w-4 h-4 mr-2" /> Clear Cart
            </Button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
              <ShieldQuestion className="w-12 h-12 opacity-20" />
              <p>Your cart is empty.</p>
              <p className="text-sm">Find cross-station matches and add them here to request access.</p>
            </div>
          ) : (
            <AnimatePresence>
              {items.map(item => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <Card className={`border ${selectedIds.has(item.id) ? 'border-primary/50 bg-primary/5' : 'bg-card'}`}>
                    <div className="p-3 flex items-start gap-3">
                      <Checkbox 
                        className="mt-1"
                        checked={selectedIds.has(item.id)} 
                        onCheckedChange={() => handleToggleSelect(item.id)} 
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Lock className="w-4 h-4 text-threat" />
                          <span className="font-mono text-sm font-semibold truncate">L0_HIT_{item.id.slice(0,8).toUpperCase()}</span>
                          <span className="ml-auto text-xs font-medium bg-foreground/10 px-2 py-0.5 rounded">
                            {(item.matchScore * 100).toFixed(1)}% Match
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-2">
                          <span>Station: {item.stationId}</span>
                          <span>&bull;</span>
                          <span>Type: {item.matchType}</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-threat" onClick={() => onRemoveItem(item.id)}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Request Form */}
      <Card className="w-full lg:w-[400px] xl:w-[450px] flex flex-col shadow-sm border h-fit">
        <form onSubmit={handleSubmit}>
          <CardHeader className="bg-card border-b pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-attention" />
              Justification Form
            </CardTitle>
          </CardHeader>
          
          <CardContent className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>Request Type</Label>
              <RadioGroup 
                value={requestMode} 
                onValueChange={(val: any) => setRequestMode(val)}
                className="flex items-center gap-4 mt-2"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="VIEW" id="r-view" />
                  <Label htmlFor="r-view" className="cursor-pointer">View Only</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="DOWNLOAD" id="r-download" />
                  <Label htmlFor="r-download" className="cursor-pointer text-threat">Download (Audited)</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="linkedCaseId">Linked Case ID</Label>
              <Input 
                id="linkedCaseId" 
                placeholder="e.g. CAS-2026-904" 
                value={linkedCaseId}
                onChange={(e) => setLinkedCaseId(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="purposeCode">Purpose Code</Label>
              <Select value={purposeCode} onValueChange={(val) => setPurposeCode(val as string)} required>
                <SelectTrigger id="purposeCode">
                  <SelectValue placeholder="Select purpose code" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INVESTIGATION">Active Investigation</SelectItem>
                  <SelectItem value="PROSECUTION">Prosecution Prep</SelectItem>
                  <SelectItem value="INTELLIGENCE">Intelligence Gathering</SelectItem>
                  <SelectItem value="AUDIT">Internal Audit</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="urgency">Urgency</Label>
              <Select value={urgency} onValueChange={(val) => setUrgency(val as string)}>
                <SelectTrigger id="urgency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ROUTINE">Routine (24-48h SLA)</SelectItem>
                  <SelectItem value="HIGH">High (4-8h SLA)</SelectItem>
                  <SelectItem value="IMMEDIATE">Immediate (Life Safety / Flight Risk)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="justification">Detailed Justification</Label>
              <Textarea 
                id="justification" 
                placeholder="Explain why this cross-station access is necessary..."
                className="min-h-[100px] resize-none"
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                required
                minLength={20}
              />
            </div>
          </CardContent>

          <CardFooter className="p-4 border-t bg-muted/10">
            <Button 
              type="submit" 
              className="w-full gap-2" 
              disabled={isSubmitting || selectedIds.size === 0 || items.length === 0}
            >
              <Send className="w-4 h-4" />
              {isSubmitting ? "Submitting..." : `Request Access to ${selectedIds.size} Items`}
            </Button>
          </CardFooter>
        </form>
      </Card>

    </div>
  );
};

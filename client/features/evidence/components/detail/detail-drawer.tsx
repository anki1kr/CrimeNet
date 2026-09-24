import React, { useState } from 'react';
import { MaskedField } from '@/components/sentinel/core/masked-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';

interface Entity {
  id: string;
  type: string;
  value: string;
  offsetStart: number;
  offsetEnd: number;
}

interface DerivedArtifact {
  id: string;
  name: string;
  tool: string;
  version: string;
  createdAt: string;
}

interface LinkedAccount {
  id: string;
  type: 'Person' | 'Account' | 'Device';
  identifier: string;
  masked: boolean;
}

interface DetailDrawerProps {
  evidenceId: string;
  classification: 'UNCLASSIFIED' | 'CONFIDENTIAL' | 'SECRET' | 'TOP SECRET';
  metadata: Record<string, string>;
  hashes: { md5: string; sha1: string; sha256: string };
  entities: Entity[];
  artifacts: DerivedArtifact[];
  linkedRecords: LinkedAccount[];
  initialNotes?: string;
  onClose: () => void;
}

export function DetailDrawer({
  evidenceId,
  classification,
  metadata,
  hashes,
  entities,
  artifacts,
  linkedRecords,
  initialNotes = '',
  onClose
}: DetailDrawerProps) {
  const [notes, setNotes] = useState(initialNotes);

  const getClassificationColor = (c: string) => {
    switch(c) {
      case 'TOP SECRET': return 'bg-red-600 text-white';
      case 'SECRET': return 'bg-orange-500 text-white';
      case 'CONFIDENTIAL': return 'bg-yellow-500 text-black';
      default: return 'bg-green-500 text-white';
    }
  };

  return (
    <div className="flex flex-col h-full w-[450px] bg-white dark:bg-gray-950 border-l shadow-2xl z-50">
      <div className="flex items-center justify-between p-4 border-b">
        <h2 className="text-lg font-semibold">Evidence Details</h2>
        <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
      </div>

      <div className="p-4 border-b flex items-center justify-between bg-gray-50 dark:bg-gray-900">
        <span className="text-sm font-medium text-gray-500">Classification</span>
        <Badge className={getClassificationColor(classification)}>
          {classification}
        </Badge>
      </div>

      <Tabs defaultValue="overview" className="flex-1 flex flex-col overflow-hidden">
        <div className="px-4 pt-2 border-b">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Info</TabsTrigger>
            <TabsTrigger value="entities">Entities</TabsTrigger>
            <TabsTrigger value="links">Links</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="flex-1">
          <TabsContent value="overview" className="p-4 m-0 space-y-6">
            <section>
              <h3 className="text-sm font-semibold mb-3">Hashes</h3>
              <div className="space-y-2 text-xs font-mono bg-gray-100 dark:bg-gray-900 p-3 rounded">
                <div className="flex justify-between break-all gap-2"><span className="text-gray-500 shrink-0">MD5:</span><span>{hashes.md5}</span></div>
                <div className="flex justify-between break-all gap-2"><span className="text-gray-500 shrink-0">SHA1:</span><span>{hashes.sha1}</span></div>
                <div className="flex justify-between break-all gap-2"><span className="text-gray-500 shrink-0">SHA256:</span><span>{hashes.sha256}</span></div>
              </div>
            </section>

            <Separator />

            <section>
              <h3 className="text-sm font-semibold mb-3">Metadata</h3>
              <div className="space-y-2 text-sm">
                {Object.entries(metadata).map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b pb-1">
                    <span className="text-gray-500">{k}</span>
                    <span className="font-medium text-right max-w-[200px] truncate">{v}</span>
                  </div>
                ))}
              </div>
            </section>

            <Separator />

            <section>
              <h3 className="text-sm font-semibold mb-3">Derived Artifacts</h3>
              <div className="space-y-3">
                {artifacts.map(a => (
                  <div key={a.id} className="p-3 border rounded text-sm bg-gray-50 dark:bg-gray-900">
                    <div className="font-medium">{a.name}</div>
                    <div className="text-xs text-gray-500 mt-1 flex justify-between">
                      <span>Tool: {a.tool} v{a.version}</span>
                      <span>{new Date(a.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </TabsContent>

          <TabsContent value="entities" className="p-4 m-0 space-y-4">
            <h3 className="text-sm font-semibold mb-2">Extracted Entities</h3>
            {entities.length === 0 ? (
              <div className="text-sm text-gray-500">No entities found.</div>
            ) : (
              <div className="space-y-2">
                {entities.map(ent => (
                  <div key={ent.id} className="p-2 border rounded flex justify-between items-center bg-gray-50 dark:bg-gray-900">
                    <div>
                      <div className="text-sm font-medium">{ent.value}</div>
                      <div className="text-xs text-gray-500 mt-0.5">Offsets: {ent.offsetStart} - {ent.offsetEnd}</div>
                    </div>
                    <Badge variant="outline">{ent.type}</Badge>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="links" className="p-4 m-0 space-y-4">
            <h3 className="text-sm font-semibold mb-2">Linked People & Accounts</h3>
            <div className="space-y-3">
              {linkedRecords.map(link => (
                <div key={link.id} className="flex flex-col p-3 border rounded bg-white dark:bg-gray-950">
                  <span className="text-xs text-gray-500 mb-1">{link.type}</span>
                  {link.masked ? (
                    <MaskedField 
                      value={link.identifier} 
                      reason="Privacy policy constraint"
                    />
                  ) : (
                    <span className="text-sm font-medium">{link.identifier}</span>
                  )}
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="notes" className="p-4 m-0 flex flex-col h-full space-y-4">
            <h3 className="text-sm font-semibold">Investigator Notes</h3>
            <Textarea 
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add your notes about this evidence here..."
              className="min-h-[200px] resize-y"
            />
            <Button className="w-full">Save Notes</Button>
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  );
}

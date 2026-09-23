'use client';

import { useState, useRef } from 'react';
import { useAgentChat, type ChatMessage } from '../hooks/use-agent-chat';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { AlertCircle, CheckCircle, XCircle, Send, Paperclip, X } from 'lucide-react';
import { useCan } from '@/lib/hooks/use-can';
import { useSession } from '@/features/auth/lib/auth-client';

interface AgentChatPanelProps {
  caseId: string;
}

export function AgentChatPanel({ caseId }: AgentChatPanelProps) {
  const { messages, sendMessage, isAwaitingApproval, isLoading, approveProposal, rejectProposal } = useAgentChat(caseId);
  const [input, setInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const canProposeWrite = useCan('graphWrite', 'write', caseId);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !file) || isAwaitingApproval || isLoading) return;
    sendMessage(input, file);
    setInput('');
    setFile(null);
  };
  
  let fileTypeLabel = 'file';
  if (file) {
     if (file.type.startsWith('image/')) fileTypeLabel = 'image';
     else if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
         fileTypeLabel = file.name.toLowerCase().includes('transaction') ? 'transaction-style CSV' : 'CDR-style CSV';
     }
  }

  return (
    <div className="flex flex-col h-full border rounded-lg overflow-hidden bg-background">
      <div className="p-4 border-b bg-muted/30">
        <h3 className="font-semibold flex items-center gap-2">
          Agent Assistant
          {!canProposeWrite && <span className="text-xs font-normal text-muted-foreground ml-2">(Read-only mode)</span>}
        </h3>
      </div>
      
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground text-sm mt-8">
              Ask a question about this case or propose graph changes.
            </div>
          )}
          
          {messages.map((msg) => (
            <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              
              {msg.isPendingApproval ? (
                <Card className="w-[90%] border-orange-200 bg-orange-50/50 shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-orange-700">
                      <AlertCircle className="h-4 w-4" />
                      Pending Approval: {msg.proposalType}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <p>The agent proposes a graph mutation:</p>
                    <div className="bg-white/50 p-2 rounded text-xs font-mono border">
                      {msg.proposal?.type === 'LinkPersonToEvidence' && (
                        <>Link <span className="font-semibold">{msg.resolvedNames?.[msg.proposal.personId!] || 'Person'}</span> <span className="text-[10px] text-muted-foreground">({msg.proposal.personId})</span> to <span className="font-semibold">{msg.resolvedNames?.[msg.proposal.evidenceFileId!] || 'Evidence'}</span> <span className="text-[10px] text-muted-foreground">({msg.proposal.evidenceFileId})</span> as {msg.proposal.relationshipType}</>
                      )}
                      {msg.proposal?.type === 'LinkPersonToPerson' && (
                        <>Link <span className="font-semibold">{msg.resolvedNames?.[msg.proposal.personAId!] || 'Person A'}</span> <span className="text-[10px] text-muted-foreground">({msg.proposal.personAId})</span> to <span className="font-semibold">{msg.resolvedNames?.[msg.proposal.personBId!] || 'Person B'}</span> <span className="text-[10px] text-muted-foreground">({msg.proposal.personBId})</span> as {msg.proposal.relationshipType}</>
                      )}
                      {msg.proposal?.type === 'LinkPersonToAsset' && (
                        <>Link <span className="font-semibold">{msg.resolvedNames?.[msg.proposal.personId!] || 'Person'}</span> <span className="text-[10px] text-muted-foreground">({msg.proposal.personId})</span> to <span className="font-semibold">{msg.resolvedNames?.[msg.proposal.assetId!] || 'Asset'}</span> <span className="text-[10px] text-muted-foreground">({msg.proposal.assetId})</span> as OWNS</>
                      )}
                      {msg.proposal?.type === 'ImportCsv' && (
                        <>Import {msg.proposal.format} CSV Data to <span className="font-semibold">{msg.resolvedNames?.[msg.proposal.evidenceFileId!] || 'Evidence'}</span> <span className="text-[10px] text-muted-foreground">({msg.proposal.evidenceFileId})</span></>
                      )}
                    </div>
                    <div>
                      <span className="font-semibold">Reasoning:</span> {msg.proposal?.reasoning}
                    </div>
                  </CardContent>
                  <CardFooter className="flex gap-2 pt-2 border-t mt-2">
                    <Button 
                      size="sm" 
                      className="bg-green-600 hover:bg-green-700" 
                      onClick={approveProposal}
                      disabled={isLoading}
                    >
                      <CheckCircle className="mr-2 h-4 w-4" /> Approve
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="text-red-600 hover:text-red-700 hover:bg-red-50" 
                      onClick={rejectProposal}
                      disabled={isLoading}
                    >
                      <XCircle className="mr-2 h-4 w-4" /> Reject
                    </Button>
                  </CardFooter>
                </Card>
              ) : (
                <div className="flex flex-col gap-1 max-w-[85%]">
                  <div 
                    className={`p-3 rounded-lg text-sm ${
                      msg.role === 'user' 
                        ? 'bg-primary text-primary-foreground rounded-tr-none' 
                        : 'bg-muted rounded-tl-none'
                    }`}
                  >
                    {msg.content.split(/(\[C\d+\]|\[G\d+\])/g).map((part: string, idx: number) => {
                      if (part.match(/^\[C\d+\]$/)) {
                        return <Button key={idx} variant="outline" size="sm" className="h-5 px-1 py-0 mx-1 text-[10px] bg-blue-100 text-blue-800 border-blue-300" onClick={() => console.log('Open Viewer', part)}>{part}</Button>;
                      }
                      if (part.match(/^\[G\d+\]$/)) {
                        return <Button key={idx} variant="outline" size="sm" className="h-5 px-1 py-0 mx-1 text-[10px] bg-purple-100 text-purple-800 border-purple-300" onClick={() => console.log('Focus Graph', part)}>{part}</Button>;
                      }
                      return <span key={idx}>{part}</span>;
                    })}
                  </div>

                  {(msg.ambiguousNames?.length ?? 0) > 0 && (
                    <div className="flex gap-1 mt-1 flex-wrap">
                      <span className="text-[10px] text-muted-foreground mr-1">Clarify:</span>
                      {msg.ambiguousNames!.map((name: string, i: number) => (
                        <Badge key={i} variant="secondary" className="text-[10px] cursor-pointer hover:bg-muted-foreground/20">{name}</Badge>
                      ))}
                    </div>
                  )}

                  {msg.role === 'agent' && (
                    <div className="flex justify-end gap-2 mt-1">
                      <Button variant="ghost" size="sm" className="h-6 text-[10px]" onClick={() => console.log('Proposing Fact')}>
                        Save as Note/Fact (PROPOSED)
                      </Button>
                    </div>
                  )}

                  {msg.cragGrade !== undefined && (
                    <div className="mt-1 text-[10px] text-muted-foreground flex items-center gap-1">
                      CRAG Grade: {msg.cragGrade}
                    </div>
                  )}

                  {msg.role === 'agent' && msg.notFoundInEvidence && (
                    <div className="mt-1 text-xs border border-orange-200 bg-orange-50/50 text-orange-700 rounded p-2 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>Not found in evidence</span>
                    </div>
                  )}
                </div>
              )}
              
            </div>
          ))}
          {isLoading && !isAwaitingApproval && (
            <div className="flex items-start">
              <div className="bg-muted max-w-[85%] p-3 rounded-lg rounded-tl-none text-sm text-muted-foreground animate-pulse">
                Thinking...
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

            <div className="p-3 border-t bg-muted/10 flex flex-col gap-2">
        {file && (
          <div className="flex items-center gap-2 bg-secondary text-secondary-foreground text-xs p-2 rounded-md max-w-fit">
            <Paperclip className="h-3 w-3" />
            <span>attached: {file.name} ({fileTypeLabel})</span>
            <button type="button" onClick={() => setFile(null)} className="hover:bg-muted p-1 rounded-full">
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <form onSubmit={handleSend} className="flex gap-2">
          <input 
            type="file" 
            className="hidden" 
            ref={fileInputRef} 
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                setFile(e.target.files[0]);
              }
            }}
            accept="image/*,.csv"
          />
          <Button 
            type="button" 
            variant="outline"
            size="icon" 
            onClick={() => fileInputRef.current?.click()}
            disabled={isAwaitingApproval || isLoading}
          >
            <Paperclip className="h-4 w-4" />
          </Button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isAwaitingApproval ? "Awaiting your approval above..." : "Ask a question or describe the attached file..."}
            disabled={isAwaitingApproval || isLoading}
            className="flex-1"
          />
          <Button 
            type="submit" 
            size="icon" 
            disabled={(!input.trim() && !file) || isAwaitingApproval || isLoading}
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

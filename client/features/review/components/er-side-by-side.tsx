import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

export interface ERVariant {
  id: string;
  name: string;
  transliterations: string[];
  secondarySignals: string[];
  evidenceSnippets: string[];
}

interface ERSideBySideProps {
  probe: ERVariant;
  candidate: ERVariant;
  score: number;
  explanationPayload: any;
  onConfirm: (reason: string) => void;
  onReject: (reason: string) => void;
  onUndo?: () => void;
  canUndo?: boolean;
}

export function ERSideBySide({
  probe,
  candidate,
  score,
  explanationPayload,
  onConfirm,
  onReject,
  onUndo,
  canUndo
}: ERSideBySideProps) {
  const t = useTranslations('Review');
  const tCommon = useTranslations('Common');

  return (
    <div className="flex flex-col gap-4 p-4 border rounded-lg bg-card">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">{t('sideBySide')}</h3>
        <div className="flex items-center gap-2">
          <Badge variant={score > 0.8 ? 'default' : 'secondary'}>Score: {(score * 100).toFixed(1)}%</Badge>
          {canUndo && (
            <Button variant="outline" size="sm" onClick={onUndo}>
              {tCommon('undo')}
            </Button>
          )}
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 border rounded-md">
          <h4 className="font-medium mb-2">{t('probe')}</h4>
          <div className="space-y-2">
            <p><strong>Name:</strong> {probe.name}</p>
            <p><strong>Variants:</strong> {probe.transliterations.join(', ')}</p>
            <p><strong>Signals:</strong> {probe.secondarySignals.join(', ')}</p>
            <ScrollArea className="h-24 bg-muted p-2 rounded text-xs">
              {probe.evidenceSnippets.map((s, i) => <p key={i}>{s}</p>)}
            </ScrollArea>
          </div>
        </div>
        
        <div className="p-4 border rounded-md">
          <h4 className="font-medium mb-2">{t('candidate')}</h4>
          <div className="space-y-2">
            <p><strong>Name:</strong> {candidate.name}</p>
            <p><strong>Variants:</strong> {candidate.transliterations.join(', ')}</p>
            <p><strong>Signals:</strong> {candidate.secondarySignals.join(', ')}</p>
            <ScrollArea className="h-24 bg-muted p-2 rounded text-xs">
              {candidate.evidenceSnippets.map((s, i) => <p key={i}>{s}</p>)}
            </ScrollArea>
          </div>
        </div>
      </div>
      
      <div className="text-sm bg-muted p-3 rounded">
        <strong>Explanation:</strong> {JSON.stringify(explanationPayload)}
      </div>

      <div className="flex justify-end gap-2 mt-4">
        <Button variant="destructive" onClick={() => onReject('Reviewer rejected')}>
          {tCommon('reject')}
        </Button>
        <Button onClick={() => onConfirm('Reviewer confirmed')}>
          {tCommon('confirm')}
        </Button>
      </div>
    </div>
  );
}

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

interface FaceReviewProps {
  probeImageUrl: string;
  candidateImageUrl: string;
  qualityScore: number;
  isCalibrated: boolean;
  restoredBadge?: boolean;
  clusterName: string;
  investigativeLeadOnly: boolean;
}

export function FaceReview({
  probeImageUrl,
  candidateImageUrl,
  qualityScore,
  isCalibrated,
  restoredBadge,
  clusterName,
  investigativeLeadOnly,
}: FaceReviewProps) {
  const t = useTranslations('Review');

  return (
    <Card className="overflow-hidden">
      {investigativeLeadOnly && (
        <div className="bg-destructive text-destructive-foreground text-center py-1 text-xs font-bold uppercase tracking-wider">
          {t('investigativeLeadOnly')}
        </div>
      )}
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <CardTitle className="text-lg">{t('faceReview')} - {clusterName}</CardTitle>
          <div className="flex gap-2">
            {!isCalibrated && <Badge variant="destructive">{t('uncalibrated')}</Badge>}
            {restoredBadge && <Badge variant="outline">Restored</Badge>}
            <Badge variant="secondary">{t('quality')}: {(qualityScore * 100).toFixed(1)}%</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div className="flex flex-col items-center gap-2">
            <h4 className="text-sm font-medium text-muted-foreground">{t('probe')}</h4>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={probeImageUrl} alt={t('probe')} className="w-full max-w-[200px] h-auto rounded border" />
          </div>
          <div className="flex flex-col items-center gap-2">
            <h4 className="text-sm font-medium text-muted-foreground">{t('candidate')}</h4>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={candidateImageUrl} alt={t('candidate')} className="w-full max-w-[200px] h-auto rounded border" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

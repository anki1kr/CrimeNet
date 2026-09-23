import { useTranslations } from 'next-intl';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function VerifyPage() {
  const t = useTranslations('Export');
  const tCommon = useTranslations('Common');

  return (
    <div className="flex justify-center items-center h-full p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t('verifySigned')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Upload Export Package (.zip)</label>
            <Input type="file" accept=".zip" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Signature (.sig)</label>
            <Input type="file" accept=".sig" />
          </div>
          <Button className="w-full mt-4">{tCommon('verify')}</Button>
        </CardContent>
      </Card>
    </div>
  );
}

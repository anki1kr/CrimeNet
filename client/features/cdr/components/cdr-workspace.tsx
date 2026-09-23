import { useTranslations } from 'next-intl';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function CdrWorkspace() {
  const t = useTranslations('CDR');

  return (
    <div className="flex flex-col gap-4 p-4 h-full">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{t('title')}</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
        <div className="md:col-span-1 space-y-4 flex flex-col">
          <Card>
            <CardHeader>
              <CardTitle>{t('towerDump')}</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Form placeholder */}
              <div className="space-y-2 text-sm">
                <div>Warrant Status: <span className="text-green-600 font-semibold">APPROVED</span></div>
                <button className="w-full border rounded p-2 bg-muted/50 hover:bg-muted">Request Dump</button>
              </div>
            </CardContent>
          </Card>
          
          <Card className="flex-1 overflow-hidden flex flex-col">
            <CardHeader>
              <CardTitle>{t('commonNumbers')}</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Number</TableHead>
                    <TableHead>Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell>+919876543210</TableCell><TableCell>45</TableCell></TableRow>
                  <TableRow><TableCell>+919876543211</TableCell><TableCell>32</TableCell></TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
        
        <div className="md:col-span-2 space-y-4 flex flex-col">
          <Card className="flex-1 flex flex-col">
            <CardHeader>
              <CardTitle>{t('coverageArea')} & {t('heatmap')}</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-0 relative min-h-[400px]">
              {/* deck.gl map placeholder */}
              <div className="absolute inset-0 bg-muted flex items-center justify-center">
                <span className="text-muted-foreground">[Deck.gl Map Rendered Here]</span>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle>{t('imeiImsiSwap')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-24 bg-muted/50 rounded flex items-center justify-center border-dashed border-2">
                Timeline visualization
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

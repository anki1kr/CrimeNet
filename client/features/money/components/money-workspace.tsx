import { useTranslations } from 'next-intl';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

export function MoneyWorkspace() {
  const t = useTranslations('Money');

  return (
    <div className="flex flex-col gap-4 p-4 h-full">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{t('title')}</h2>
        <Button variant="outline"><Download className="mr-2 h-4 w-4" /> {t('watchList')} Export</Button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
        <Card className="flex flex-col h-full">
          <CardHeader>
            <CardTitle>{t('muleScore')} & Fired Rules</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Rules</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>1234567890</TableCell>
                  <TableCell className="text-red-600 font-bold">95</TableCell>
                  <TableCell className="text-xs">Rapid Cash Out, High Frequency</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>0987654321</TableCell>
                  <TableCell className="text-orange-500 font-bold">72</TableCell>
                  <TableCell className="text-xs">Dormant Account Active</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        
        <div className="space-y-4 flex flex-col h-full">
          <Card className="flex-1">
            <CardHeader>
              <CardTitle>Trail Explorer</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-full min-h-[200px] bg-muted/50 rounded border-dashed border-2 flex items-center justify-center">
                Path search visualization
              </div>
            </CardContent>
          </Card>
          
          <Card className="flex-1">
            <CardHeader>
              <CardTitle>{t('upiGraph')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-full min-h-[200px] bg-muted/50 rounded border-dashed border-2 flex items-center justify-center">
                UPI Handle Graph
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

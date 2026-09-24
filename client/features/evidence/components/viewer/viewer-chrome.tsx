import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { AlertCircle, Download, Clock, Eye } from 'lucide-react';

interface ViewerChromeProps {
  evidenceTitle: string;
  remainingViews: number;
  expiryDate: string;
  hasDownloadGrant: boolean;
  children: React.ReactNode;
}

export function ViewerChrome({
  evidenceTitle,
  remainingViews,
  expiryDate,
  hasDownloadGrant,
  children,
}: ViewerChromeProps) {
  const [enhancedCopy, setEnhancedCopy] = useState(false);

  return (
    <div className="flex flex-col h-screen w-full bg-black text-white">
      {/* Top Header Chrome */}
      <header className="h-14 border-b border-gray-800 flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center space-x-4">
          <h1 className="font-semibold text-sm truncate max-w-md">{evidenceTitle}</h1>
          <Badge variant="outline" className="text-gray-400 border-gray-600 bg-gray-900">
            SECURE VIEW
          </Badge>
        </div>

        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-4 text-xs text-gray-400">
            <div className="flex items-center space-x-1" title="Remaining Views">
              <Eye className="w-4 h-4" />
              <span>{remainingViews} views left</span>
            </div>
            <div className="flex items-center space-x-1 text-orange-400" title="Access Expiry">
              <Clock className="w-4 h-4" />
              <span>Expires {new Date(expiryDate).toLocaleString()}</span>
            </div>
          </div>

          <div className="flex items-center space-x-3 pl-4 border-l border-gray-800">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-medium text-gray-300">Enhanced Copy</span>
              <Switch 
                checked={enhancedCopy} 
                onCheckedChange={setEnhancedCopy} 
                className="data-[state=checked]:bg-blue-600"
              />
              {enhancedCopy && (
                <Badge variant="secondary" className="bg-blue-900/50 text-blue-300 border-blue-800">
                  AI Enhanced
                </Badge>
              )}
            </div>

            {hasDownloadGrant && (
              <Button size="sm" variant="outline" className="border-gray-600 hover:bg-gray-800">
                <Download className="w-4 h-4 mr-2" />
                Download Original
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-hidden bg-gray-950">
        <div className={`h-full w-full ${enhancedCopy ? 'contrast-125 saturate-110' : ''}`}>
          {children}
        </div>
      </main>

      {/* Footer Status */}
      <footer className="h-8 border-t border-gray-800 flex items-center justify-between px-4 text-xs text-gray-500 shrink-0">
        <div className="flex items-center">
          <AlertCircle className="w-3 h-3 mr-1" />
          Access logged. Unauthorized sharing is strictly prohibited.
        </div>
        <div>
          CrimeNet Secure Viewer v2.1
        </div>
      </footer>
    </div>
  );
}

import Image from 'next/image';
import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// Types
interface FaceBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tier: 'High' | 'Medium' | 'Low';
}

interface SecureViewerProps {
  evidenceId: string;
  pages: number;
  type: 'pdf' | 'image' | 'table';
  ocrText?: string;
  exifData?: Record<string, string>;
  faceBoxes?: FaceBox[];
  citedOffsets?: { start: number; end: number; label: string }[];
}

export function SecureViewer({
  evidenceId,
  pages,
  type,
  ocrText,
  exifData,
  faceBoxes,
  citedOffsets,
}: SecureViewerProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);

  const tileUrl = `/api/evidence/${evidenceId}/tile/${currentPage}?watermark=true`;

  return (
    <div className="flex h-full w-full overflow-hidden bg-gray-50 dark:bg-gray-900">
      {/* Thumbnails Sidebar */}
      <div className="w-48 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex flex-col">
        <div className="p-3 border-b text-sm font-medium">Pages</div>
        <ScrollArea className="flex-1 p-2">
          {Array.from({ length: pages }).map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentPage(i + 1)}
              className={`w-full aspect-[3/4] mb-2 border-2 rounded ${currentPage === i + 1 ? 'border-blue-500' : 'border-transparent'}`}
            >
              <Image unoptimized fill
                src={`/api/evidence/${evidenceId}/tile/${i + 1}?watermark=true&thumb=true`}
                alt={`Page ${i + 1}`}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </ScrollArea>
      </div>

      {/* Main Viewer Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {/* Toolbar */}
        <div className="h-12 border-b flex items-center px-4 justify-between bg-white dark:bg-gray-950">
          <div className="text-sm font-medium">Page {currentPage} of {pages}</div>
          <div className="flex items-center space-x-2">
            <button onClick={() => setZoom(Math.max(50, zoom - 25))} className="px-2 py-1 bg-gray-100 rounded text-sm hover:bg-gray-200">-</button>
            <span className="text-sm w-12 text-center">{zoom}%</span>
            <button onClick={() => setZoom(Math.min(300, zoom + 25))} className="px-2 py-1 bg-gray-100 rounded text-sm hover:bg-gray-200">+</button>
          </div>
        </div>

        {/* Canvas Area */}
        <div className="flex-1 overflow-auto p-8 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
          <div
            className="relative bg-white shadow-lg transition-transform"
            style={{
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'center center',
            }}
          >
            {/* The tile is streamed with watermark from server */}
            <Image unoptimized fill 
              src={tileUrl}
              alt={`Evidence ${evidenceId} page ${currentPage}`}
              className="max-w-none pointer-events-none"
            />
            
            {/* Face Boxes */}
            {faceBoxes?.map((face) => (
              <div
                key={face.id}
                className="absolute border-2 border-red-500"
                style={{
                  left: `${face.x}%`,
                  top: `${face.y}%`,
                  width: `${face.width}%`,
                  height: `${face.height}%`,
                }}
              >
                <div className="absolute -top-6 left-0 flex space-x-1">
                  <Badge variant={face.tier === 'High' ? 'destructive' : 'secondary'}>
                    {face.tier}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Side Panel (OCR / EXIF) */}
      <div className="w-80 border-l border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex flex-col">
        <Tabs defaultValue="ocr" className="flex-1 flex flex-col h-full">
          <div className="p-2 border-b">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="ocr">OCR Text</TabsTrigger>
              <TabsTrigger value="exif">EXIF / Meta</TabsTrigger>
            </TabsList>
          </div>
          
          <ScrollArea className="flex-1">
            <TabsContent value="ocr" className="p-4 m-0 text-sm whitespace-pre-wrap font-mono">
              {ocrText ? ocrText : 'No OCR text available for this page.'}
              {citedOffsets?.map((offset, i) => (
                <div key={i} className="mt-4 p-2 bg-yellow-50 border-l-2 border-yellow-400 text-xs">
                  Cited: {offset.label} (Offset: {offset.start}-{offset.end})
                </div>
              ))}
            </TabsContent>
            
            <TabsContent value="exif" className="p-4 m-0">
              <div className="bg-red-50 text-red-700 p-3 rounded text-xs mb-4">
                <strong>Privacy Notice:</strong> EXIF data may contain precise geolocation and device identifiers. Handle with care.
              </div>
              <div className="space-y-2 text-sm">
                {exifData ? Object.entries(exifData).map(([key, value]) => (
                  <div key={key} className="flex justify-between border-b pb-1">
                    <span className="font-medium text-gray-500">{key}</span>
                    <span className="truncate max-w-[150px]" title={value}>{value}</span>
                  </div>
                )) : 'No EXIF data found.'}
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </div>
    </div>
  );
}

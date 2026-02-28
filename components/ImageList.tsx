
'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useImageStore } from '@/store/useImageStore';
import { useVersionStore } from '@/store/useVersionStore';
import { Button } from '@/components/ui/button';
import { LayoutGrid, List as ListIcon, Trash2, Download, ZoomIn, Image as ImageIcon, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { formatSmartTime } from '@/lib/date-utils';
import { Dialog, DialogContent, DialogClose } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/confirm-dialog';

export const ImageList = () => {
  const { images, layout, toggleLayout, deleteImage, fetchImages, isLoading } = useImageStore();
  const { selectedVersionId } = useVersionStore();
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [selectedImages, setSelectedImages] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedVersionId) {
      fetchImages(selectedVersionId);
      setSelectedImages(new Set());
      setIsSelectionMode(false);
    }
  }, [selectedVersionId, fetchImages]);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    if (deleteId) {
      await deleteImage(deleteId);
      toast.success('删除成功');
      setDeleteId(null);
    }
  };

  const handleDownload = (url: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = url;
    link.download = `image-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleSelection = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const newSet = new Set(selectedImages);
      if (newSet.has(id)) {
          newSet.delete(id);
      } else {
          newSet.add(id);
      }
      setSelectedImages(newSet);
  };

  const handleBatchDownload = () => {
      if (selectedImages.size === 0) {
          toast.warning('请先选择图片');
          return;
      }
      
      let downloadCount = 0;
      selectedImages.forEach((id) => {
          const img = images.find(i => i.id === id);
          if (img) {
              setTimeout(() => {
                  const link = document.createElement('a');
                  link.href = img.url;
                  link.download = `image-${id.slice(0, 8)}.png`;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
              }, downloadCount * 500); // Stagger downloads
              downloadCount++;
          }
      });
      toast.success(`开始下载 ${downloadCount} 张图片`);
      setIsSelectionMode(false);
      setSelectedImages(new Set());
  };

  const handleToggleSelectAll = () => {
      if (selectedImages.size === images.length) {
          setSelectedImages(new Set());
      } else {
          setSelectedImages(new Set(images.map(i => i.id)));
      }
  };

  const formatFileSize = (sizeKB?: number) => {
    if (!sizeKB) return '未知大小';
    if (sizeKB < 1024) {
      return `${sizeKB.toFixed(1)} KB`;
    }
    return `${(sizeKB / 1024).toFixed(2)} MB`;
  };

  if (!selectedVersionId) {
    return (
        <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-8 bg-card border-l border-border">
            <ImageIcon className="w-12 h-12 mb-4 opacity-20" />
            <p>请选择一个版本查看生成的图片</p>
        </div>
    );
  }

  return (
    <div className="flex flex-col min-w-0 bg-card border-l border-border h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card sticky top-0 z-10 flex-none">
        <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground">生成结果</h2>
            <span className="bg-muted text-muted-foreground px-2 py-0.5 rounded-full text-xs font-semibold border border-border">
                {images.length}
            </span>
        </div>
        <div className="flex items-center gap-2">
            {isSelectionMode ? (
                <>
                    <Button variant="ghost" size="sm" onClick={handleToggleSelectAll}>
                        {selectedImages.size === images.length ? '取消全选' : '全选'}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setIsSelectionMode(false)}>
                        取消
                    </Button>
                    <Button 
                        size="sm" 
                        onClick={handleBatchDownload}
                        disabled={selectedImages.size === 0}
                    >
                        下载 ({selectedImages.size})
                    </Button>
                </>
            ) : (
                <>
                    <div className="flex bg-muted p-0.5 rounded-lg border border-border">
                        <button 
                            className={cn("p-1.5 rounded transition-all", layout === 'grid' ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                            onClick={() => toggleLayout('grid')}
                        >
                            <LayoutGrid className="w-[18px] h-[18px]" />
                        </button>
                        <button 
                            className={cn("p-1.5 rounded transition-all", layout === 'list' ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                            onClick={() => toggleLayout('list')}
                        >
                            <ListIcon className="w-[18px] h-[18px]" />
                        </button>
                    </div>
                    <button 
                        className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors" 
                        title="批量选择"
                        onClick={() => setIsSelectionMode(true)}
                    >
                        <Download className="w-[20px] h-[20px]" />
                    </button>
                </>
            )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 bg-muted/30">
        {isLoading ? (
            <div className="flex justify-center py-8 text-muted-foreground">Loading...</div>
        ) : images.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
            <ImageIcon className="w-12 h-12 mb-4 opacity-20" />
            <p>暂无生成记录</p>
          </div>
        ) : (
          <div className={cn(
            layout === 'grid' 
              ? "columns-2 gap-4 space-y-4" 
              : "flex flex-col gap-2"
          )}>
            {images.map((img) => (
              <div
                key={img.id}
                className={cn(
                  "group bg-card rounded-xl overflow-hidden border border-border shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer break-inside-avoid",
                  layout === 'grid' ? "mb-4" : "flex h-[72px]"
                )}
                onClick={(e) => {
                    if (isSelectionMode) {
                        toggleSelection(img.id, e);
                    } else {
                        setPreviewImage(img.url);
                    }
                }}
              >
                {/* Image Container */}
                <div className={cn(
                    "relative overflow-hidden bg-muted",
                    layout === 'grid' ? "w-full" : "w-[72px] h-full flex-shrink-0"
                )}>
                  {/* Selection Overlay */}
                  {isSelectionMode && (
                      <div className={cn(
                          "absolute inset-0 z-20 transition-colors flex items-center justify-center",
                          selectedImages.has(img.id) ? "bg-primary/20" : "bg-black/10 hover:bg-black/20"
                      )}>
                          <div className={cn(
                              "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                              selectedImages.has(img.id) 
                                ? "bg-primary border-primary" 
                                : "bg-black/20 border-white/50"
                          )}>
                              {selectedImages.has(img.id) && (
                                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-white"><polyline points="20 6 9 17 4 12"></polyline></svg>
                              )}
                          </div>
                      </div>
                  )}

                  {layout === 'grid' ? (
                      <Image 
                        src={img.url} 
                        alt="generated" 
                        width={img.width || 1024}
                        height={img.height || 1024}
                        className="w-full h-auto block transition-transform duration-700 group-hover:scale-105"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        placeholder="blur"
                        blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/+F9PQAI8wNPvd7POQAAAABJRU5ErkJggg=="
                      />
                  ) : (
                      <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-105">
                          <Image
                            src={img.url}
                            alt="generated"
                            fill
                            className="object-cover"
                            sizes="72px"
                            placeholder="blur"
                            blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/+F9PQAI8wNPvd7POQAAAABJRU5ErkJggg=="
                          />
                      </div>
                  )}
                  
                  {/* Hover Actions (Grid only) */}
                  {layout === 'grid' && (
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1">
                        <button 
                            className="bg-black/50 hover:bg-black/70 text-white p-1.5 rounded-lg backdrop-blur-sm"
                            onClick={(e) => {
                                e.stopPropagation();
                                setPreviewImage(img.url);
                            }}
                        >
                            <ZoomIn className="w-4 h-4" />
                        </button>
                        <button 
                            className="bg-black/50 hover:bg-black/70 text-white p-1.5 rounded-lg backdrop-blur-sm hover:bg-red-500/70"
                            onClick={(e) => handleDelete(img.id, e)}
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className={cn("p-3", layout === 'list' && "flex-1 flex flex-col justify-center")}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded border border-border">
                        {img.width}x{img.height}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                        {formatFileSize(img.sizeKB)}
                    </span>
                  </div>
                  {layout === 'list' && (
                      <div className="text-[10px] text-muted-foreground mt-1">
                          {formatSmartTime(img.createdAt)}
                      </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-screen-xl w-full h-full max-h-screen p-0 bg-black/90 border-none">
            <div className="relative w-full h-full flex items-center justify-center p-4" onClick={() => setPreviewImage(null)}>
                <button 
                    className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-white/20 transition-colors z-50"
                    onClick={(e) => {
                        e.stopPropagation();
                        setPreviewImage(null);
                    }}
                >
                    <X className="w-6 h-6" />
                </button>
                {previewImage && (
                    <img 
                        src={previewImage} 
                        alt="preview" 
                        className="max-w-full max-h-full object-contain shadow-2xl"
                        onClick={(e) => e.stopPropagation()} 
                    />
                )}
            </div>
        </DialogContent>
      </Dialog>
      
      <ConfirmDialog 
        open={!!deleteId} 
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="删除图片"
        description="确定要删除这张图片吗？此操作无法撤销。"
        onConfirm={confirmDelete}
        variant="destructive"
      />
    </div>
  );
};


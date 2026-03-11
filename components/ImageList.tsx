
'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useImageStore } from '@/store/useImageStore';
import { useVersionStore } from '@/store/useVersionStore';
import { Button } from '@/components/ui/button';
import { LayoutGrid, List as ListIcon, Trash2, Download, ZoomIn, Image as ImageIcon, X, Clock, ChevronLeft, ChevronRight, Timer } from 'lucide-react';
import { cn, formatFileSize } from '@/lib/utils';
import { toast } from 'sonner';
import { formatSmartTime } from '@/lib/date-utils';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/confirm-dialog';

interface ImageListProps {
  readOnly?: boolean;
}

export const ImageList = ({ readOnly }: ImageListProps) => {
  const { images, layout, toggleLayout, deleteImage, fetchImages, isLoading } = useImageStore();
  const { selectedVersionId } = useVersionStore();
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [selectedImages, setSelectedImages] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  
  // Clean up selection mode if version changes
  useEffect(() => {
    if (selectedVersionId) {
      fetchImages(selectedVersionId);
      setSelectedImages(new Set());
      setIsSelectionMode(false);
    }
  }, [selectedVersionId, fetchImages]);

  // Actually, user might want to select all first.
  // Let's use isSelectionMode as the main toggle, but auto-enable it when checkbox clicked.

  const handlePrev = (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!previewImage || images.length <= 1) return;
      const currentIndex = images.findIndex(i => i.url === previewImage);
      if (currentIndex === -1) return;
      const prevIndex = (currentIndex - 1 + images.length) % images.length;
      setPreviewImage(images[prevIndex].url);
  };

  const handleNext = (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!previewImage || images.length <= 1) return;
      const currentIndex = images.findIndex(i => i.url === previewImage);
      if (currentIndex === -1) return;
      const nextIndex = (currentIndex + 1) % images.length;
      setPreviewImage(images[nextIndex].url);
  };

  // Keyboard navigation
  useEffect(() => {
      if (!previewImage) return;
      const handleKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'ArrowLeft') handlePrev();
          if (e.key === 'ArrowRight') handleNext();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewImage, images]); // images dep needed for next/prev logic

  // Touch navigation
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
      setTouchEnd(null);
      setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
      setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
      if (!touchStart || !touchEnd) return;
      const distance = touchStart - touchEnd;
      const isLeftSwipe = distance > 50;
      const isRightSwipe = distance < -50;
      if (isLeftSwipe) handleNext();
      if (isRightSwipe) handlePrev();
  };

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTargetId(id);
    setIsConfirmDeleteOpen(true);
  };

  const confirmDelete = async () => {
    if (deleteTargetId) {
      await deleteImage(deleteTargetId);
      toast.success('删除成功');
      setDeleteTargetId(null);
    }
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

  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  const confirmBatchDelete = async () => {
      if (selectedImages.size === 0) return;
      setIsBatchDeleting(true);
      try {
          // Sequential delete to reuse existing single delete logic
          // Ideally should have a batch delete API, but this works for now
          for (const id of Array.from(selectedImages)) {
              await deleteImage(id);
          }
          toast.success(`已删除 ${selectedImages.size} 张图片`);
          setSelectedImages(new Set());
      } catch {
          toast.error('批量删除部分失败');
      } finally {
          setIsBatchDeleting(false);
      }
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
      // Keep selection mode active or not? User might want to do other things.
      // But typically we clear selection after action.
      // Let's keep selection mode but clear selection? Or just keep everything.
      // Requirement doesn't specify, but usually clear selection is good.
      setSelectedImages(new Set());
  };

  const handleSingleDownload = (url: string, id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const link = document.createElement('a');
      link.href = url;
      link.download = `image-${id.slice(0, 8)}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('下载已开始');
  };

  const handleToggleSelectAll = () => {
      if (selectedImages.size === images.length) {
          setSelectedImages(new Set());
      } else {
          setSelectedImages(new Set(images.map(i => i.id)));
      }
  };
  
  // When a checkbox is clicked, we ensure selection mode is on
  const handleCheckboxChange = (id: string, checked: boolean) => {
      if (checked) {
          setIsSelectionMode(true);
          setSelectedImages(prev => new Set(prev).add(id));
      } else {
          const newSet = new Set(selectedImages);
          newSet.delete(id);
          setSelectedImages(newSet);
          // If no images selected, should we exit selection mode?
          // Requirement: "When check any image, top right becomes batch actions"
          // So if none selected, maybe revert? Or keep it until user cancels.
          // Let's keep it until user explicitly cancels or clicks "Cancel" button.
          // But actually, UX is better if we exit when size is 0?
          // "当勾选任一图片后，右上角会变成批量操作的按钮" implies state depends on > 0 selection.
          if (newSet.size === 0) {
              setIsSelectionMode(false);
          }
      }
  };

  // Removed local formatFileSize in favor of util import
  
  if (!selectedVersionId) {
    return (
        <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-8 bg-card border-l border-border">
            <ImageIcon className="w-12 h-12 mb-4 opacity-20" />
            <p>请选择一个版本查看生成的图片</p>
        </div>
    );
  }

  // Handle batch deletion confirmation
  const handleBatchDeleteClick = () => {
      setIsConfirmDeleteOpen(true);
      setDeleteTargetId(null); // null means batch
  };

  const handleConfirmAction = async () => {
      if (deleteTargetId) {
          await confirmDelete();
      } else {
          await confirmBatchDelete();
      }
      setIsConfirmDeleteOpen(false);
  };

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
            {selectedImages.size > 0 && !readOnly ? (
                <>
                    <Button variant="ghost" size="sm" onClick={() => {
                        if (selectedImages.size === images.length) {
                            setSelectedImages(new Set());
                        } else {
                            const newSet = new Set(images.map(i => i.id));
                            setSelectedImages(newSet);
                        }
                    }}>
                        {selectedImages.size === images.length ? '取消全选' : '全选'}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => {
                        setSelectedImages(new Set());
                        setIsSelectionMode(false);
                    }}>
                        取消
                    </Button>
                    <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={handleBatchDownload}
                    >
                        批量下载 ({selectedImages.size})
                    </Button>
                    <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => {
                            setIsConfirmDeleteOpen(true);
                            setDeleteTargetId(null);
                        }}
                    >
                        批量删除 ({selectedImages.size})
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
                    "relative overflow-hidden bg-muted group",
                    layout === 'grid' ? "w-full" : "w-[72px] h-full flex-shrink-0"
                )}>
                  {/* Selection Checkbox */}
                  <div 
                    className={cn(
                        "absolute top-2 left-2 z-30 transition-opacity duration-200",
                        selectedImages.has(img.id) ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                    )}
                    onClick={(e) => e.stopPropagation()}
                  >
                      <input 
                        type="checkbox" 
                        className="w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer shadow-sm"
                        checked={selectedImages.has(img.id)}
                        onChange={(e) => handleCheckboxChange(img.id, e.target.checked)}
                      />
                  </div>

                  {/* Selection Overlay */}
                  {selectedImages.has(img.id) && (
                      <div className="absolute inset-0 z-20 bg-primary/10 pointer-events-none" />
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
                        unoptimized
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
                            unoptimized
                          />
                      </div>
                  )}
                  
                  {/* Hover Actions (Grid only) */}
                  {/* Removed overlay actions as requested */}
                </div>

                {/* Info */}
                <div className={cn("p-3", layout === 'list' && "flex-1 flex flex-col justify-center")}>
                  <div className="flex flex-col gap-1.5">
                    {/* Row 1: Filename + Size */}
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground leading-tight">
                        <span className="truncate max-w-[70%]" title={`image-${img.id.slice(0, 8)}.png`}>
                            image-{img.id.slice(0, 8)}.png
                        </span>
                        <span className="whitespace-nowrap font-mono">
                            {formatFileSize(img.sizeKB)}
                        </span>
                    </div>

                    {/* Row 2: Time + Duration + Actions */}
                    <div className="flex items-center justify-between mt-1">
                        <div className="text-[10px] text-muted-foreground flex items-center gap-2 overflow-hidden">
                             <span className="flex items-center gap-1 whitespace-nowrap">
                                <Clock className="w-3 h-3 opacity-70" />
                                {formatSmartTime(img.createdAt)}
                             </span>
                             {img.duration && (
                                <span className="flex items-center gap-0.5 text-[9px] bg-muted-foreground/10 px-1 rounded whitespace-nowrap" title={`耗时: ${img.duration}ms`}>
                                    <Timer className="w-2.5 h-2.5 opacity-70" />
                                    {img.duration < 1000 ? `${img.duration}ms` : `${(img.duration / 1000).toFixed(1)}s`}
                                </span>
                             )}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0 ml-1">
                             <button 
                                className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                                title="查看大图"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewImage(img.url);
                                }}
                            >
                                <ZoomIn className="w-3.5 h-3.5" />
                            </button>
                            <button 
                                className="p-1 text-muted-foreground hover:text-primary hover:bg-muted rounded transition-colors"
                                title="下载图片"
                                onClick={(e) => handleSingleDownload(img.url, img.id, e)}
                            >
                                <Download className="w-3.5 h-3.5" />
                            </button>
                            {!readOnly && (
                                <button 
                                    className="p-1 text-muted-foreground hover:text-destructive hover:bg-muted rounded transition-colors"
                                    title="删除图片"
                                    onClick={(e) => handleDelete(img.id, e)}
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black/95 border-none" aria-describedby={undefined}>
            <DialogTitle className="sr-only">图片预览</DialogTitle>
            <div 
                className="relative w-full h-[80vh] flex flex-col"
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
            >
                <div className="absolute top-4 right-4 z-50">
                    <button onClick={() => setPreviewImage(null)} className="text-white/70 hover:text-white p-2 rounded-full bg-black/20 hover:bg-black/40 backdrop-blur-sm transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>
                
                <div className="flex-1 relative flex items-center justify-center bg-black/95">
                    {/* Navigation Buttons */}
                    {images.length > 1 && (
                        <>
                            <button 
                                className="absolute left-4 z-50 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white/70 hover:text-white transition-colors backdrop-blur-sm"
                                onClick={handlePrev}
                            >
                                <ChevronLeft className="w-8 h-8" />
                            </button>
                            <button 
                                className="absolute right-4 z-50 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white/70 hover:text-white transition-colors backdrop-blur-sm"
                                onClick={handleNext}
                            >
                                <ChevronRight className="w-8 h-8" />
                            </button>
                        </>
                    )}

                    {previewImage && (
                        <Image
                            src={previewImage}
                            alt="preview"
                            fill
                            className="object-contain"
                            unoptimized
                        />
                    )}
                </div>

                {/* Footer Info */}
                <div className="flex-none p-6 bg-black/80 backdrop-blur-md border-t border-white/10 text-white">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-2">
                            {(() => {
                                const currentImg = images.find(i => i.url === previewImage);
                                if (!currentImg) return null;
                                return (
                                    <>
                                        <div className="flex items-center gap-3 text-sm">
                                            {currentImg.version && (
                                                <>
                                                    <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                                                        {currentImg.version.modelProvider}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                                        {currentImg.version.modelName}
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60 font-mono">
                                            <span className="flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded border border-white/10 text-blue-200">
                                                <ImageIcon className="w-3 h-3" />
                                                {currentImg.width}x{currentImg.height}
                                            </span>
                                            {currentImg.ratio && (
                                                <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10 text-orange-200">
                                                    {currentImg.ratio}
                                                </span>
                                            )}
                                            <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10 text-green-200">
                                                {formatFileSize(currentImg.sizeKB)}
                                            </span>
                                            <span className="flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded border border-white/10 text-gray-200">
                                                <Clock className="w-3 h-3" />
                                                {formatSmartTime(currentImg.createdAt)}
                                            </span>
                                            {currentImg.duration && (
                                                <span className="flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded border border-white/10 text-yellow-200">
                                                    <Timer className="w-3 h-3" />
                                                    {currentImg.duration < 1000 ? `${currentImg.duration}ms` : `${(currentImg.duration / 1000).toFixed(2)}s`}
                                                </span>
                                            )}
                                        </div>
                                    </>
                                );
                            })()}
                        </div>

                        <div className="flex gap-2">
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const currentImg = images.find(i => i.url === previewImage);
                                    if (currentImg) handleSingleDownload(currentImg.url, currentImg.id, e);
                                }}
                                className="text-white border-white/20 hover:bg-white/20 bg-white/5"
                            >
                                <Download className="w-4 h-4 mr-2" />
                                下载原图
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </DialogContent>
      </Dialog>
      
      <ConfirmDialog 
        open={isConfirmDeleteOpen} 
        onOpenChange={setIsConfirmDeleteOpen}
        title={deleteTargetId ? "删除图片" : "批量删除图片"}
        description={deleteTargetId ? "确定要删除这张图片吗？此操作无法撤销。" : `确定要删除选中的 ${selectedImages.size} 张图片吗？此操作无法撤销。`}
        onConfirm={handleConfirmAction}
        variant="destructive"
        loading={isBatchDeleting}
      />
    </div>
  );
};

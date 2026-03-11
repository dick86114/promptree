'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useVersionStore, VersionNode } from '@/store/useVersionStore';
import { formatSmartTime } from '@/lib/date-utils';
import { Clock, X, Download, Maximize2, Image as ImageIcon, Scale, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatFileSize } from '@/lib/utils';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

function getNodeConfigView(node: VersionNode) {
    const cfg = (node.config && typeof node.config === 'object') ? (node.config as Record<string, unknown>) : {};
    const width = typeof cfg.width === 'number' ? cfg.width : null;
    const height = typeof cfg.height === 'number' ? cfg.height : null;
    const ratio = typeof cfg.ratio === 'string' ? cfg.ratio : null;
    const referenceImages = Array.isArray(cfg.referenceImages)
        ? cfg.referenceImages.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        : [];
    return { width, height, ratio, referenceImages };
}

const OverviewNode = ({ node, label, onImageClick, onReferenceClick }: { 
    node: VersionNode; 
    label: string;
    onImageClick: (url: string, node: VersionNode) => void;
    onReferenceClick: (url: string) => void;
}) => {
    const hasChildren = node.children && node.children.length > 0;
    const { width, height, ratio, referenceImages } = getNodeConfigView(node);
    
    return (
        <div className="relative">
            {/* Node Content */}
            <div className="flex items-start gap-4 mb-6 group">
                {/* Version Label */}
                <div className="flex-shrink-0 mt-1 relative z-10">
                    <div className="h-6 px-2 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shadow-sm">
                        <span className="text-xs font-bold text-primary font-mono">{label}</span>
                    </div>
                </div>

                {/* Card */}
                <div className="flex-1 min-w-0 bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex flex-col md:flex-row gap-6 mb-3 pb-3 border-b border-border/50">
                        {/* Left: Prompt */}
                        <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium whitespace-pre-wrap leading-relaxed">
                                {node.prompt || "无提示词"}
                            </div>
                        </div>

                        {/* Right: Meta Info */}
                        <div className="flex-shrink-0 flex flex-col gap-2 md:w-64 md:border-l md:border-border/50 md:pl-6">
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-medium bg-muted text-muted-foreground px-2 py-0.5 rounded flex items-center gap-1.5" title="图片数量">
                                    <ImageIcon className="w-3 h-3" />
                                    {node.images?.length || 0}
                                </span>
                                <span className="flex items-center gap-1 bg-muted text-muted-foreground px-2 py-0.5 rounded border border-border text-xs">
                                    <Clock className="w-3 h-3" />
                                    {formatSmartTime(node.createdAt)}
                                </span>
                            </div>

                            <div className="flex flex-col gap-2 text-xs text-muted-foreground">
                                <span className="px-2 py-1 rounded bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800 text-center">
                                    {node.modelProvider} / {node.modelName}
                                </span>
                                <div className="flex gap-2">
                                    {width && height && (
                                        <span className="flex-1 flex items-center justify-center gap-1 bg-muted px-2 py-1 rounded border border-border">
                                            <Scale className="w-3 h-3" />
                                            {width}x{height}
                                        </span>
                                    )}
                                    {ratio && (
                                        <span className="flex-1 flex items-center justify-center bg-muted px-2 py-1 rounded border border-border">
                                            {ratio}
                                        </span>
                                    )}
                                </div>
                                {referenceImages.length > 0 && (
                                    <div className="flex gap-1 mt-1 overflow-x-auto pb-1">
                                        {referenceImages.map((refImg: string, idx: number) => (
                                            <div 
                                                key={idx} 
                                                className="relative w-8 h-8 flex-shrink-0 rounded overflow-hidden border border-border bg-muted group/ref cursor-zoom-in" 
                                                title="参考图" 
                                                onClick={() => onReferenceClick(refImg)}
                                            >
                                                <Image 
                                                    src={refImg} 
                                                    alt={`ref-${idx}`} 
                                                    fill 
                                                    className="object-cover"
                                                    sizes="32px"
                                                />
                                                <div className="absolute inset-0 bg-black/0 group-hover/ref:bg-black/10 transition-colors" />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Image Grid */}
                    {node.images && node.images.length > 0 ? (
                        <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 gap-2">
                            {node.images.map((img) => (
                                <div 
                                    key={img.id} 
                                    className="relative aspect-square rounded overflow-hidden bg-muted cursor-pointer group/img border border-border"
                                    onClick={() => onImageClick(img.url, node)}
                                >
                                    <Image
                                        src={img.url}
                                        alt="generated"
                                        fill
                                        className="object-cover transition-transform group-hover/img:scale-110"
                                        sizes="64px"
                                        unoptimized
                                    />
                                    {/* Hover Overlay */}
                                    <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover/img:opacity-100">
                                        <Maximize2 className="w-4 h-4 text-white drop-shadow-md" />
                                    </div>
                                    <div className="absolute bottom-1 right-1 px-1 py-0.5 bg-black/50 backdrop-blur-[2px] rounded text-[10px] text-white/90 font-mono opacity-0 group-hover/img:opacity-100 transition-opacity">
                                        {formatSmartTime(img.createdAt)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-xs text-muted-foreground italic py-2">
                            此版本未生成图片
                        </div>
                    )}
                </div>
            </div>

            {/* Children Tree */}
            {hasChildren && (
                <div className="pl-3 ml-3 border-l-2 border-border/50 space-y-2">
                    {node.children.map((child, index) => (
                        <div key={child.id} className="relative pl-6 pt-2">
                            {/* Horizontal connection line */}
                            <div className="absolute left-0 top-[22px] w-6 h-0.5 bg-border/50 rounded-r-full" />
                            <OverviewNode 
                                node={child} 
                                label={`${label}.${node.children!.length - index}`}
                                onImageClick={onImageClick}
                                onReferenceClick={onReferenceClick}
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export const ProjectOverview = ({ projectId, readOnly }: { projectId: string; readOnly?: boolean }) => {
    const { overviewVersions, fetchOverviewData, isLoading } = useVersionStore();
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [referencePreviewImage, setReferencePreviewImage] = useState<string | null>(null);
    const [activeNode, setActiveNode] = useState<VersionNode | null>(null);

    const handlePrev = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (!previewImage || !activeNode?.images || activeNode.images.length <= 1) return;
        const currentIndex = activeNode.images.findIndex(i => i.url === previewImage);
        if (currentIndex === -1) return;
        const prevIndex = (currentIndex - 1 + activeNode.images.length) % activeNode.images.length;
        setPreviewImage(activeNode.images[prevIndex].url);
    };

    const handleNext = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (!previewImage || !activeNode?.images || activeNode.images.length <= 1) return;
        const currentIndex = activeNode.images.findIndex(i => i.url === previewImage);
        if (currentIndex === -1) return;
        const nextIndex = (currentIndex + 1) % activeNode.images.length;
        setPreviewImage(activeNode.images[nextIndex].url);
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
    }, [previewImage, activeNode]); 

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

    useEffect(() => {
        if (projectId) {
            fetchOverviewData(projectId);
        }
    }, [projectId, fetchOverviewData]);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mr-3"></div>
                正在加载项目全览...
            </div>
        );
    }

    return (
        <div className="p-8 pb-32 max-w-[1600px] mx-auto">
            {overviewVersions.length === 0 ? (
                <div className="text-center text-muted-foreground py-20">
                    暂无版本数据
                </div>
            ) : (
                <div className="space-y-8">
                    {overviewVersions.map((node, index) => (
                        <OverviewNode 
                            key={node.id} 
                            node={node} 
                            label={`v${overviewVersions.length - index}`}
                            onImageClick={(url, node) => {
                                setPreviewImage(url);
                                setActiveNode(node);
                            }}
                            onReferenceClick={setReferencePreviewImage}
                        />
                    ))}
                </div>
            )}

            {/* Reference Preview Dialog */}
            <Dialog open={!!referencePreviewImage} onOpenChange={() => setReferencePreviewImage(null)}>
                <DialogContent 
                    className="max-w-[90vw] max-h-[90vh] p-0 overflow-hidden bg-transparent border-none shadow-none flex items-center justify-center [&>button]:hidden outline-none"
                    onClick={() => setReferencePreviewImage(null)}
                >
                    <DialogTitle className="sr-only">预览参考图</DialogTitle>
                    {referencePreviewImage && (
                        <div 
                            className="relative w-auto h-auto max-w-[90vw] max-h-[90vh]"
                            onClick={(e) => e.stopPropagation()} 
                        >
                            <img 
                                src={referencePreviewImage} 
                                alt="Reference Preview" 
                                className="object-contain max-w-full max-h-[90vh] rounded-lg shadow-2xl"
                            />
                            <button 
                                onClick={() => setReferencePreviewImage(null)}
                                className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 transition-colors backdrop-blur-sm"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Preview Dialog */}
            <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
                <DialogContent className="max-w-5xl p-0 overflow-hidden bg-black/95 border-none" aria-describedby={undefined}>
                    <DialogTitle className="sr-only">图片预览</DialogTitle>
                    <div 
                className="relative w-full h-[85vh] flex flex-col"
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
                            {activeNode?.images && activeNode.images.length > 1 && (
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

                        {activeNode && (
                            <div className="flex-none p-6 bg-black/80 backdrop-blur-md border-t border-white/10 text-white">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-3 text-sm">
                                            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                                                {activeNode.modelProvider}
                                            </span>
                                            <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                                {activeNode.modelName}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60 font-mono">
                                            {(() => {
                                                const { width, height, ratio } = getNodeConfigView(activeNode);
                                                return (
                                                    <>
                                                        {width && height && (
                                                            <span className="flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded border border-white/10 text-blue-200">
                                                                <ImageIcon className="w-3 h-3" />
                                                                {width}x{height}
                                                            </span>
                                                        )}
                                                        {ratio && (
                                                            <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10 text-orange-200">
                                                                {ratio}
                                                            </span>
                                                        )}
                                                    </>
                                                );
                                            })()}
                                            {(() => {
                                                const img = activeNode.images?.find(i => i.url === previewImage);
                                                return img ? (
                                                    <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10 text-green-200">
                                                        {formatFileSize(img.sizeKB)}
                                                    </span>
                                                ) : null;
                                            })()}
                                            <span className="flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded border border-white/10 text-gray-200">
                                                <Clock className="w-3 h-3" />
                                                {(() => {
                                                    const img = activeNode.images?.find(i => i.url === previewImage);
                                                    return img ? formatSmartTime(img.createdAt) : formatSmartTime(activeNode.createdAt);
                                                })()}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex gap-2">
                                        <Button 
                                            variant="outline" 
                                            size="sm" 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                // Need to find the image ID for downloading
                                                const img = activeNode.images?.find(i => i.url === previewImage);
                                                if (img) {
                                                    const link = document.createElement('a');
                                                    link.href = img.url;
                                                    link.download = `image-${img.id.slice(0, 8)}.png`;
                                                    document.body.appendChild(link);
                                                    link.click();
                                                    document.body.removeChild(link);
                                                }
                                            }}
                                            className="text-white border-white/20 hover:bg-white/20 bg-white/5"
                                        >
                                            <Download className="w-4 h-4 mr-2" />
                                            下载原图
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

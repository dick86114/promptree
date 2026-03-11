
'use client';

import React, { useState, useEffect } from 'react';
import { useVersionStore, type VersionNode } from '@/store/useVersionStore';
import { useImageStore, type Image } from '@/store/useImageStore';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import { Loader2, Wand2, Sliders, Image as ImageIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import NextImage from 'next/image';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { getModelCapabilities } from '@/lib/model-capabilities';

interface VersionDetailProps {
  readOnly?: boolean;
}

export const VersionDetail = ({ readOnly }: VersionDetailProps) => {
  const { versions, selectedVersionId, addGeneratedImages } = useVersionStore();
  const { addImage } = useImageStore();
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateCount, setGenerateCount] = useState(1);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Helper to find version in tree
  const findVersion = (nodes: VersionNode[], id: string): VersionNode | null => {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = findVersion(node.children, id);
        if (found) return found;
      }
    }
    return null;
  };

  const selectedVersion = selectedVersionId ? findVersion(versions, selectedVersionId) : null;
  
  const config = (selectedVersion?.config || {}) as { 
    width?: number; 
    height?: number; 
    ratio?: string;
    count?: number;
    configId?: string;
    referenceImages?: string[];
  };

  useEffect(() => {
    if (selectedVersion) {
      setGenerateCount(config.count || 1);
    }
  }, [selectedVersion]);

  const handleGenerate = async () => {
    if (!selectedVersion) return;
    const provider = typeof (config as { provider?: unknown }).provider === 'string' ? (config as { provider: string }).provider : null;
    const refs = Array.isArray(config.referenceImages) ? config.referenceImages.filter((v) => typeof v === 'string' && v.trim()).length : 0;
    if (refs > 0) {
        const caps = getModelCapabilities({ provider, model: selectedVersion.modelName });
        if (!caps.supportsImg2Img) {
            toast.error('当前模型不支持参考图生图，请移除参考图或更换模型');
            return;
        }
        if (refs > caps.maxReferenceImages) {
            toast.error(`当前模型最多支持 ${caps.maxReferenceImages} 张参考图`);
            return;
        }
    }

    setIsGenerating(true);
    try {
        const configId = config.configId;
        
        if (!configId) {
            throw new Error("无法获取配置ID，请检查版本数据");
        }

        // Loop for generate count
        const promises = Array.from({ length: generateCount }).map(() => 
            fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: selectedVersion.prompt,
                    // Pass full config to support all parameters like negative prompt, steps, cfg etc.
                    // We merge config with explicit params to ensure defaults.
                    ...config,
                    configId: configId,
                    versionId: selectedVersion.id,
                    model: selectedVersion.modelName,
                    width: config.width || 1024,
                    height: config.height || 1024,
                })
            }).then(async (res) => {
                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || '生成失败');
                }
                return res.json();
            })
        );

        const results: Image[] = await Promise.all(promises);
        
        // Enrich images with version metadata
        const enrichedResults = results.map(img => ({
            ...img,
            version: {
                modelProvider: selectedVersion.modelProvider,
                modelName: selectedVersion.modelName,
                config: selectedVersion.config
            }
        }));

        // Add all images
        enrichedResults.forEach(data => addImage(data));
        
        // Update image count in version tree
        addGeneratedImages(selectedVersion.id, enrichedResults);
        
        toast.success(`成功生成 ${results.length} 张图片`);

    } catch (error: unknown) {
        console.error(error);
        const message = error instanceof Error ? error.message : '生成失败';
        toast.error(`生成失败: ${message}`);
    } finally {
        setIsGenerating(false);
    }
  };

  if (!selectedVersion) {
    return (
      <div className="border border-border bg-card p-6 shadow-[0_-4px_24px_rgba(0,0,0,0.03)] z-20 flex-none h-[200px] flex items-center justify-center text-muted-foreground md:rounded-none rounded-xl md:rounded-t-none">
        请选择一个版本查看详情
      </div>
    );
  }

  return (
    <>
    <div className="border-t border-border bg-card p-4 md:p-6 shadow-[0_-4px_24px_rgba(0,0,0,0.03)] z-20 flex-none md:rounded-none rounded-t-xl md:rounded-t-none">
        <div className="flex flex-col md:flex-row items-stretch gap-6 h-full">
            {/* Left: Prompt Text */}
            <div className="flex-1 min-w-0 flex flex-col">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Sliders className="w-4 h-4" />
                    提示词
                </h3>
                <div className="bg-muted/50 border border-border rounded-lg p-4 flex-1 overflow-y-auto min-h-[100px] md:min-h-[120px] flex flex-col">
                    <p className="text-sm text-foreground leading-relaxed font-mono whitespace-pre-wrap flex-1">
                        {selectedVersion.prompt}
                    </p>
                    {config.referenceImages && config.referenceImages.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-border/50 flex-none">
                            <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5 opacity-80">
                                <ImageIcon className="w-3 h-3" />
                                参考图 ({config.referenceImages.length})
                            </h4>
                            <div className="flex flex-wrap gap-2">
                                {config.referenceImages.map((img, idx) => (
                                    <div 
                                        key={idx} 
                                        className="relative group w-16 h-16 rounded-md overflow-hidden border border-border/50 bg-background hover:ring-2 hover:ring-primary/50 transition-all cursor-zoom-in shadow-sm" 
                                        onClick={() => setPreviewImage(img)}
                                        title="点击查看原图"
                                    >
                                        <NextImage src={img} alt={`ref-${idx}`} fill className="object-cover" sizes="64px" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
            
            {/* Right: Params & Action */}
            <div className="w-full md:w-auto md:min-w-[300px] md:max-w-[400px] flex flex-col gap-4 flex-shrink-0 md:border-l md:border-border md:pl-6 border-t md:border-t-0 pt-4 md:pt-0">
                 <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-xs text-muted-foreground">服务商</span>
                        <span className="font-medium text-foreground bg-muted px-2 py-0.5 rounded text-xs">
                            {selectedVersion.modelProvider}
                        </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-xs text-muted-foreground whitespace-nowrap mr-2">模型</span>
                        <span className="font-medium text-foreground bg-muted px-2 py-0.5 rounded text-xs text-right break-all" title={selectedVersion.modelName}>
                            {selectedVersion.modelName}
                        </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-xs text-muted-foreground">分辨率</span>
                        <span className="font-medium text-foreground bg-muted px-2 py-0.5 rounded text-xs">
                            {config.width || '?'} x {config.height || '?'}
                        </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-xs text-muted-foreground">比例</span>
                        <span className="font-medium text-foreground bg-muted px-2 py-0.5 rounded text-xs">
                            {config.ratio || '自定义'}
                        </span>
                    </div>
                    <div className="flex justify-between items-center text-sm h-10">
                        <div className="flex items-center text-xs">
                            <span className="text-muted-foreground">生成</span>
                            <Select value={String(generateCount)} onValueChange={(v) => setGenerateCount(Number(v))} disabled={readOnly}>
                                <SelectTrigger className="h-9 w-9 mx-2 text-xl italic font-serif font-bold text-blue-600 border border-blue-100 bg-blue-50/50 hover:bg-blue-50 hover:border-blue-200 transition-all focus:ring-0 justify-center rounded-md shadow-sm p-0 [&>svg]:hidden">
                                    <span>{generateCount}</span>
                                </SelectTrigger>
                                <SelectContent align="center" className="min-w-[44px]">
                                    {[1, 2, 3, 4].map(num => (
                                        <SelectItem key={num} value={String(num)} className="text-lg font-serif italic justify-center">
                                            {num}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <span className="text-muted-foreground">张</span>
                        </div>
                        <span className="text-xs font-medium text-muted-foreground bg-muted/50 px-2 py-0.5 rounded">
                            {(config.width || 1024) <= 800 ? '快速' : (config.width || 1024) >= 2048 ? '高清' : '标准'}
                        </span>
                    </div>
                 </div>

                 <div className="mt-auto pt-4">
                    <Button 
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white h-10 rounded-lg font-bold shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] text-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                        onClick={handleGenerate}
                        disabled={isGenerating || readOnly}
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                <span>生成中...</span>
                            </>
                        ) : (
                            <>
                                <Wand2 className="w-5 h-5" />
                                <span>{readOnly ? '游客模式不可生成' : '立即生成'}</span>
                            </>
                        )}
                    </Button>
                 </div>
            </div>
        </div>
    </div>

    <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent 
            className="max-w-[90vw] max-h-[90vh] p-0 overflow-hidden bg-transparent border-none shadow-none flex items-center justify-center [&>button]:hidden outline-none"
            onClick={() => setPreviewImage(null)}
        >
            <DialogTitle className="sr-only">预览图片</DialogTitle>
            {previewImage && (
                <div 
                    className="relative w-auto h-auto max-w-[90vw] max-h-[90vh]"
                    onClick={(e) => e.stopPropagation()} 
                >
                    <img 
                        src={previewImage} 
                        alt="Preview" 
                        className="object-contain max-w-full max-h-[90vh] rounded-lg shadow-2xl"
                    />
                    <button 
                        onClick={() => setPreviewImage(null)}
                        className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 transition-colors backdrop-blur-sm"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            )}
        </DialogContent>
    </Dialog>
    </>
  );
};

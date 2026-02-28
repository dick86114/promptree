
'use client';

import React, { useState } from 'react';
import { useVersionStore } from '@/store/useVersionStore';
import { useImageStore } from '@/store/useImageStore';
import { Button } from '@/components/ui/button';
import { Loader2, Wand2, Sliders } from 'lucide-react';
import { toast } from 'sonner';

export const VersionDetail = () => {
  const { versions, selectedVersionId } = useVersionStore();
  const { addImage } = useImageStore();
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateCount, setGenerateCount] = useState(1);

  // Helper to find version in tree
  const findVersion = (nodes: any[], id: string): any => {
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

  const handleGenerate = async () => {
    if (!selectedVersion) return;
    setIsGenerating(true);
    try {
        const config = selectedVersion.config || {};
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

        const results = await Promise.all(promises);
        
        // Add all images
        results.forEach(data => addImage(data));
        
        toast.success(`成功生成 ${results.length} 张图片`);

    } catch (error: any) {
        console.error(error);
        toast.error(`生成失败: ${error.message}`);
    } finally {
        setIsGenerating(false);
    }
  };

  if (!selectedVersion) {
    return (
      <div className="border-t border-border bg-card p-6 shadow-[0_-4px_24px_rgba(0,0,0,0.03)] z-20 flex-none h-[200px] flex items-center justify-center text-muted-foreground">
        请选择一个版本查看详情
      </div>
    );
  }

  const config = selectedVersion.config || {};

  return (
    <div className="border-t border-border bg-card p-4 md:p-6 shadow-[0_-4px_24px_rgba(0,0,0,0.03)] z-20 flex-none">
        <div className="flex flex-col md:flex-row items-stretch gap-6 h-full">
            {/* Left: Prompt Text */}
            <div className="flex-1 min-w-0 flex flex-col">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Sliders className="w-4 h-4" />
                    提示词
                </h3>
                <div className="bg-muted/50 border border-border rounded-lg p-4 flex-1 overflow-y-auto min-h-[100px] md:min-h-[120px]">
                    <p className="text-sm text-foreground leading-relaxed font-mono whitespace-pre-wrap">
                        {selectedVersion.prompt}
                    </p>
                </div>
            </div>
            
            {/* Center: Count Selection (Desktop) */}
            <div className="hidden md:flex flex-col items-center justify-center border-l border-border pl-6 pr-2 gap-2">
                <span className="text-sm font-bold text-muted-foreground mb-1">数量</span>
                <div className="flex flex-col gap-2">
                    {[4, 3, 2, 1].map(num => (
                        <button
                            key={num}
                            className={`w-10 h-10 flex items-center justify-center rounded-xl text-sm font-medium transition-all border-2 ${
                                generateCount === num 
                                    ? 'bg-blue-50 border-blue-500 text-blue-600' 
                                    : 'bg-slate-50 border-transparent text-muted-foreground hover:bg-slate-100'
                            }`}
                            onClick={() => setGenerateCount(num)}
                            title={`生成 ${num} 张`}
                        >
                            {num}
                        </button>
                    ))}
                </div>
            </div>
            
            {/* Right: Params & Action */}
            <div className="w-full md:w-64 flex flex-col gap-4 flex-shrink-0 md:border-l md:border-border md:pl-6 border-t md:border-t-0 pt-4 md:pt-0">
                 <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-xs text-muted-foreground">服务商</span>
                        <span className="font-medium text-foreground bg-muted px-2 py-0.5 rounded text-xs">
                            {selectedVersion.modelProvider}
                        </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-xs text-muted-foreground">模型</span>
                        <span className="font-medium text-foreground bg-muted px-2 py-0.5 rounded text-xs truncate max-w-[140px]" title={selectedVersion.modelName}>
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
                 </div>

                 <div className="mt-auto pt-2">
                    {/* Mobile Count Selection */}
                    <div className="md:hidden mb-4">
                        <span className="text-sm font-bold text-muted-foreground mb-2 block">数量</span>
                        <div className="flex gap-3">
                            {[1, 2, 3, 4].map(num => (
                                <button
                                    key={num}
                                    className={`flex-1 h-10 flex items-center justify-center rounded-xl text-sm font-medium transition-all border-2 ${
                                        generateCount === num 
                                            ? 'bg-blue-50 border-blue-500 text-blue-600' 
                                            : 'bg-slate-50 border-transparent text-muted-foreground hover:bg-slate-100'
                                    }`}
                                    onClick={() => setGenerateCount(num)}
                                    title={`生成 ${num} 张`}
                                >
                                    {num}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-2 px-1">
                        <span>生成 {generateCount} 张</span>
                        <span>{(config.width || 1024) * (config.height || 1024) > 1024*1024 ? '高清' : '标准'}</span>
                    </div>
                    <Button 
                        className="w-full bg-gradient-to-br from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white h-12 rounded-xl font-bold shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] text-base border border-white/10"
                        onClick={handleGenerate}
                        disabled={isGenerating}
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                <span>生成中...</span>
                            </>
                        ) : (
                            <>
                                <Wand2 className="w-5 h-5" />
                                <span>立即生成</span>
                            </>
                        )}
                    </Button>
                 </div>
            </div>
        </div>
    </div>
  );
};


'use client';

import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useVersionStore } from '@/store/useVersionStore';
import { Loader2, X, Sparkles, Clipboard, Settings2, ChevronRight, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';

interface CreateBranchModalProps {
  isOpen: boolean;
  onClose: () => void;
  parentId?: string | null;
  projectId: string;
}

export const CreateBranchModal = ({ isOpen, onClose, parentId, projectId }: CreateBranchModalProps) => {
  const { addVersion, versions } = useVersionStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Form State
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState('');
  const [ratio, setRatio] = useState('1:1');
  const [resolution, setResolution] = useState('1024');
  const [count, setCount] = useState('1');
  
  // Data State
  const [providers, setProviders] = useState<any[]>([]);
  const [availableModels, setAvailableModels] = useState<string[]>([]);

  // Fetch Providers
  useEffect(() => {
    if (isOpen) {
        fetch('/api/configs')
            .then(res => res.json())
            .then(data => {
                setProviders(data);
                
                // If creating main branch (no parent), set default provider
                if (!parentId) {
                    const defaultP = data.find((p: any) => p.isDefault) || data[0];
                    if (defaultP) {
                        setProvider(defaultP.id);
                    }
                } else {
                    // Try to match parent provider
                    const findNode = (nodes: any[]): any => {
                        for (const node of nodes) {
                            if (node.id === parentId) return node;
                            if (node.children) {
                                const found = findNode(node.children);
                                if (found) return found;
                            }
                        }
                        return null;
                    };
                    const parentNode = findNode(versions);
                    if (parentNode && parentNode.config) {
                        const matchedProvider = data.find((p: any) => p.provider === parentNode.config.provider);
                        if (matchedProvider) {
                            setProvider(matchedProvider.id);
                            // We also want to set model, but model list depends on provider selection
                            // We can set it in a timeout or separate effect, but let's just let user select model for now
                            // or rely on the model effect below to pick first one.
                            // Better: check if parent model is in this provider's list
                            if (matchedProvider.models.includes(parentNode.config.model)) {
                                setTimeout(() => setModel(parentNode.config.model), 0);
                            }
                        }
                    }
                }
            })
            .catch(console.error);
    }
  }, [isOpen, parentId, versions]);

  // Populate form from parent node (Prompt & Ratio & Config)
  useEffect(() => {
    if (isOpen && parentId) {
        const findNode = (nodes: any[]): any => {
            for (const node of nodes) {
                if (node.id === parentId) return node;
                if (node.children) {
                    const found = findNode(node.children);
                    if (found) return found;
                }
            }
            return null;
        };
        
        const parentNode = findNode(versions);
        if (parentNode) {
            setPrompt(parentNode.prompt);
            if (parentNode.config) {
                if (parentNode.config.ratio) {
                    setRatio(parentNode.config.ratio);
                }
                if (parentNode.config.resolution) {
                    setResolution(String(parentNode.config.resolution));
                }
                if (parentNode.config.count) {
                    setCount(String(parentNode.config.count));
                }
                
                // Inherit provider and model
                // Wait for providers list to be loaded first
                if (providers.length > 0 && parentNode.config.provider) {
                    // Try to match by configId first (most reliable)
                    let matchedProvider = null;
                    if (parentNode.config.configId) {
                        matchedProvider = providers.find(p => p.id === parentNode.config.configId);
                    }
                    
                    // Fallback to provider type string if configId not found or match failed
                    if (!matchedProvider) {
                        matchedProvider = providers.find(p => p.provider === parentNode.config.provider);
                    }

                    if (matchedProvider) {
                        setProvider(matchedProvider.id);
                        // Also set model if available in this provider
                        if (parentNode.config.model && Array.isArray(matchedProvider.models) && matchedProvider.models.includes(parentNode.config.model)) {
                            setPreferredModel(parentNode.config.model);
                        }
                    }
                }
            }
        }
    } else if (isOpen) {
        setPrompt('');
        setRatio('1:1');
        setResolution('1024');
        setCount('1');
        setPreferredModel(null);
    }
  }, [isOpen, parentId, versions, providers]); // Add providers to dep

  // State to hold inherited model temporarily
  const [preferredModel, setPreferredModel] = useState<string | null>(null);

  // Update models when provider changes
  useEffect(() => {
    if (provider && providers.length > 0) {
        const config = providers.find(p => p.id === provider);
        if (config) {
            let models: string[] = [];
            if (Array.isArray(config.models)) {
                models = config.models;
            }
            setAvailableModels(models);
            
            // Logic to select model:
            // 1. If preferredModel is valid for this provider, use it.
            // 2. Else use the first available model.
            
            // NOTE: models.includes(preferredModel) check might fail if case sensitivity differs 
            // or if preferredModel has extra spaces. Let's be lenient if possible, but strict is safer.
            // However, we should also check if `model` is already set to something valid to avoid overwriting user selection 
            // if this effect runs due to other deps. But `provider` changing means we MUST reset model.
            
            if (preferredModel && models.includes(preferredModel)) {
                setModel(preferredModel);
                // Clear preference after use? No, keep it stable for this modal session or until provider changes manually.
                // If we clear it, re-renders might switch back to models[0].
            } else if (models.length > 0) {
                // Only default to first model if current model is invalid for new provider
                // OR if we just switched providers.
                // Since `model` state might be stale from previous provider, we should reset it.
                setModel(models[0]);
            } else {
                setModel('');
            }
        }
    }
  }, [provider, providers]); // Remove preferredModel from dep to avoid loop, let provider change trigger this.

  // We need to trigger model update when preferredModel changes too, but only if provider matches.
  // Actually, we can combine the logic.
  useEffect(() => {
      if (preferredModel && availableModels.includes(preferredModel)) {
          setModel(preferredModel);
      }
  }, [preferredModel, availableModels]);

  const handleSubmit = async () => {
    if (!prompt.trim()) {
        toast.error('请输入提示词');
        return;
    }
    if (!provider || !model) {
        toast.error('请选择服务商和模型');
        return;
    }

    setIsSubmitting(true);
    try {
        // Calculate dimensions based on resolution and ratio
        const baseRes = parseInt(resolution);
        let width = baseRes, height = baseRes;
        
        if (ratio === '16:9') { width = baseRes; height = Math.round(baseRes * 9 / 16); }
        else if (ratio === '9:16') { width = Math.round(baseRes * 9 / 16); height = baseRes; }
        else if (ratio === '4:3') { width = baseRes; height = Math.round(baseRes * 3 / 4); }
        else if (ratio === '3:4') { width = Math.round(baseRes * 3 / 4); height = baseRes; }
        else if (ratio === '3:2') { width = baseRes; height = Math.round(baseRes * 2 / 3); }
        
        // Ensure even numbers
        width = Math.round(width / 2) * 2;
        height = Math.round(height / 2) * 2;

        // Find selected config to get provider name
        const selectedConfig = providers.find(p => p.id === provider);
        
        const payload = {
            projectId,
            parentId: parentId || null,
            prompt,
            config: {
                configId: provider, // Store the config ID
                provider: selectedConfig?.provider,
                model,
                width,
                height,
                ratio,
                resolution: baseRes,
                count: parseInt(count)
            }
        };

        const res = await fetch(`/api/projects/${projectId}/versions`, { 
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if (!res.ok) {
            throw new Error('创建失败');
        }

        const newVersion = await res.json();
        
        // Transform and add to store
        const node = {
            id: newVersion.id,
            parentId: newVersion.parentId,
            prompt: newVersion.prompt,
            promptPreview: newVersion.prompt.slice(0, 40),
            modelProvider: selectedConfig?.provider || 'Unknown',
            modelName: model,
            config: payload.config,
            createdAt: newVersion.createdAt,
            children: [],
            isExpanded: true
        };
        
        addVersion(node);
        toast.success('创建成功');
        onClose();
        setPrompt(''); // Reset form
        
        // Auto select the new version
        // We need to access selectVersion from store, but it's not destructured above.
        // We can use useVersionStore.getState().selectVersion(node.id) or add to destructure.
        // Since we are inside component, let's use the hook.
        // But hook is top level.
        // Let's just use getState for now or better, pass selectVersion in props? 
        // No, store is best.
        useVersionStore.getState().selectVersion(node.id);
        
    } catch (error: any) {
        console.error(error);
        toast.error('创建失败，请重试');
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[640px] p-0 overflow-hidden bg-background border-border shadow-2xl rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
            <h3 className="text-xl font-bold tracking-tight text-foreground">
                {parentId ? '新建子分支' : '新建主分支'}
            </h3>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(100vh-200px)] space-y-6">
            {/* Prompt Input */}
            <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">提示词内容</Label>
                <div className="relative">
                    <textarea 
                        className="w-full rounded-lg border-input bg-muted/50 text-foreground focus:border-primary focus:ring-primary min-h-[160px] p-4 text-sm leading-relaxed resize-none placeholder:text-muted-foreground focus:outline-none focus:ring-1 border" 
                        placeholder="在此输入您的提示词，例如：A futuristic city floating in the clouds, cyberpunk style, neon lights..."
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                    ></textarea>
                    <div className="absolute bottom-3 right-3 flex gap-2">
                        <button 
                            className="p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-background transition-colors shadow-sm border border-transparent hover:border-border" 
                            title="优化提示词"
                            type="button"
                        >
                            <Sparkles className="w-4 h-4" />
                        </button>
                        <button 
                            className="p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-background transition-colors shadow-sm border border-transparent hover:border-border" 
                            title="从剪贴板粘贴"
                            type="button"
                            onClick={async () => {
                                try {
                                    const text = await navigator.clipboard.readText();
                                    setPrompt(text);
                                } catch (err) {
                                    toast.error('无法读取剪贴板');
                                }
                            }}
                        >
                            <Clipboard className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Configuration Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Model Provider */}
                <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">模型服务商</Label>
                    <Select value={provider} onValueChange={setProvider}>
                        <SelectTrigger className="h-11 bg-card border-input">
                            <SelectValue placeholder="选择服务商" />
                        </SelectTrigger>
                        <SelectContent>
                            {providers.map(p => (
                                <SelectItem key={p.id} value={p.id}>{p.name || p.provider}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Specific Model */}
                <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">对应模型</Label>
                    <Select value={model} onValueChange={setModel} disabled={!provider}>
                        <SelectTrigger className="h-11 bg-card border-input">
                            <SelectValue placeholder="选择模型" />
                        </SelectTrigger>
                        <SelectContent>
                            {availableModels.map(m => (
                                <SelectItem key={m} value={m}>{m}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Aspect Ratio & Resolution & Count */}
            <div className="grid grid-cols-1 gap-5">
                <div className="space-y-3">
                    <Label className="text-sm font-medium text-foreground">生图尺寸比例</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                            { value: '1:1', w: 8, h: 8 },
                            { value: '16:9', w: 10, h: 6 },
                            { value: '4:3', w: 9, h: 7 },
                            { value: '3:2', w: 9, h: 6 },
                            { value: '9:16', w: 6, h: 10 }
                        ].map((item) => (
                            <label key={item.value} className="relative group cursor-pointer">
                                <input 
                                    type="radio" 
                                    name="aspect-ratio" 
                                    className="peer sr-only" 
                                    value={item.value}
                                    checked={ratio === item.value}
                                    onChange={(e) => setRatio(e.target.value)}
                                />
                                <div className="flex flex-col items-center justify-center p-3 rounded-lg border border-border bg-card peer-checked:border-primary peer-checked:bg-primary/5 peer-checked:ring-1 peer-checked:ring-primary transition-all hover:border-muted-foreground/30 h-[88px]">
                                    <div 
                                        className="border-2 border-muted-foreground/40 rounded-sm mb-2 peer-checked:border-primary transition-colors"
                                        style={{ width: `${item.w * 4}px`, height: `${item.h * 4}px` }}
                                    ></div>
                                    <span className="text-xs font-medium text-muted-foreground peer-checked:text-primary transition-colors">
                                        {item.value}
                                    </span>
                                </div>
                            </label>
                        ))}
                    </div>
                </div>

                <div className="space-y-3">
                    <Label className="text-sm font-medium text-foreground">分辨率 (长边)</Label>
                    <div className="grid grid-cols-3 gap-3">
                        {[
                            { value: '800', label: '800px', desc: '快速生成' },
                            { value: '1024', label: '1024px', desc: '标准质量' },
                            { value: '2048', label: '2048px', desc: '高清画质' }
                        ].map((item) => (
                            <label key={item.value} className="relative group cursor-pointer">
                                <input 
                                    type="radio" 
                                    name="resolution" 
                                    className="peer sr-only" 
                                    value={item.value}
                                    checked={resolution === item.value}
                                    onChange={(e) => setResolution(e.target.value)}
                                />
                                <div className="flex flex-col items-center justify-center p-3 rounded-lg border border-border bg-card peer-checked:border-primary peer-checked:bg-primary/5 peer-checked:ring-1 peer-checked:ring-primary transition-all hover:border-muted-foreground/30 h-[72px]">
                                    <span className="text-sm font-bold text-foreground peer-checked:text-primary transition-colors">
                                        {item.label}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground mt-1">
                                        {item.desc}
                                    </span>
                                </div>
                            </label>
                        ))}
                    </div>
                </div>
            </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-muted/30 px-6 py-4 border-t border-border flex justify-end gap-3">
            <button 
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg text-sm font-bold text-muted-foreground hover:text-foreground bg-card border border-border hover:bg-muted transition-all shadow-sm"
            >
                取消
            </button>
            <button 
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-lg text-sm font-bold text-primary-foreground bg-primary hover:bg-primary/90 transition-all shadow-md shadow-primary/20 flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
                {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                    <PlusCircle className="w-4 h-4" />
                )}
                确认创建
            </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useVersionStore, type VersionNode } from '@/store/useVersionStore';
import { Loader2, Sparkles, Clipboard, Plus, Image as ImageIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import Image from 'next/image';

interface CreateBranchModalProps {
  isOpen: boolean;
  onClose: () => void;
  parentId?: string | null;
  projectId: string;
  readOnly?: boolean;
}

interface ProviderConfig {
  id: string;
  provider: string;
  name?: string | null;
  models?: string[];
  isDefault?: boolean;
}

export const CreateBranchModal = ({ isOpen, onClose, parentId, projectId, readOnly }: CreateBranchModalProps) => {
  const { addVersion, versions } = useVersionStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  // Form State
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState('');
  const [ratio, setRatio] = useState('1:1');
  const [resolution, setResolution] = useState('1024');
  const [count, setCount] = useState('1');
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [prompt]);
  
  // Data State
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  
  const findNodeById = useCallback((nodes: VersionNode[], targetId: string): VersionNode | null => {
    for (const node of nodes) {
      if (node.id === targetId) return node;
      if (node.children.length > 0) {
        const found = findNodeById(node.children, targetId);
        if (found) return found;
      }
    }
    return null;
  }, []);

  // Fetch Providers
  useEffect(() => {
    if (isOpen) {
        fetch('/api/configs')
            .then(res => res.json())
            .then((data: ProviderConfig[]) => {
                setProviders(data);
                
                // If creating main branch (no parent), set default provider
                if (!parentId) {
                    const defaultP = data.find((p) => p.isDefault) || data[0];
                    if (defaultP) {
                        setProvider(defaultP.id);
                    }
                } else {
                    // Try to match parent provider
                    const parentNode = findNodeById(versions, parentId);
                    if (parentNode && parentNode.config && typeof parentNode.config === 'object') {
                        const parentConfig = parentNode.config as { provider?: string; model?: string };
                        const matchedProvider = data.find((p) => p.provider === parentConfig.provider);
                        if (matchedProvider) {
                            setProvider(matchedProvider.id);
                            if (matchedProvider.models && parentConfig.model && typeof parentConfig.model === 'string' && matchedProvider.models.includes(parentConfig.model)) {
                                const modelToSet = parentConfig.model;
                                setTimeout(() => setModel(modelToSet), 0);
                            }
                        }
                    }
                }
            })
            .catch(console.error);
    }
  }, [isOpen, parentId, versions, findNodeById]);

  // Populate form from parent node (Prompt & Ratio & Config & Images)
  useEffect(() => {
    if (isOpen && parentId) {
        const parentNode = findNodeById(versions, parentId);
        if (parentNode) {
            setPrompt(parentNode.prompt);
            if (parentNode.config && typeof parentNode.config === 'object') {
                const parentConfig = parentNode.config as {
                  ratio?: string;
                  resolution?: number;
                  count?: number;
                  provider?: string;
                  model?: string;
                  configId?: string;
                  referenceImages?: string[];
                };
                if (parentConfig.ratio) {
                    setRatio(parentConfig.ratio);
                }
                if (parentConfig.resolution) {
                    setResolution(String(parentConfig.resolution));
                }
                if (parentConfig.count) {
                    setCount(String(parentConfig.count));
                }
                if (parentConfig.referenceImages && Array.isArray(parentConfig.referenceImages)) {
                    setReferenceImages(parentConfig.referenceImages);
                }
                
                // Inherit provider and model
                // Wait for providers list to be loaded first
                if (providers.length > 0 && parentConfig.provider) {
                    let matchedProvider = null;
                    if (parentConfig.configId) {
                        matchedProvider = providers.find(p => p.id === parentConfig.configId);
                    }
                    
                    if (!matchedProvider) {
                        matchedProvider = providers.find(p => p.provider === parentConfig.provider);
                    }

                    if (matchedProvider) {
                        setProvider(matchedProvider.id);
                        if (parentConfig.model && Array.isArray(matchedProvider.models) && matchedProvider.models.includes(parentConfig.model)) {
                            setPreferredModel(parentConfig.model);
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
        setReferenceImages([]);
        setPreferredModel(null);
    }
  }, [isOpen, parentId, versions, providers, findNodeById]);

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
            
            if (preferredModel && models.includes(preferredModel)) {
                setModel(preferredModel);
            } else if (models.length > 0) {
                setModel(models[0]);
            } else {
                setModel('');
            }
        }
    }
  }, [provider, providers, preferredModel]);

  useEffect(() => {
      if (preferredModel && availableModels.includes(preferredModel)) {
          setModel(preferredModel);
      }
  }, [preferredModel, availableModels]);

  const handleUploadFiles = async (files: File[]) => {
      if (referenceImages.length + files.length > 4) {
          toast.error('最多只能上传4张参考图');
          return;
      }
      setIsUploading(true);
      try {
          const newImages = [...referenceImages];
          // Process uploads sequentially to maintain order
          for (const file of files) {
              const formData = new FormData();
              formData.append('file', file);
              
              const res = await fetch('/api/upload', { 
                  method: 'POST', 
                  body: formData 
              });
              
              if (res.ok) {
                  const data = await res.json();
                  newImages.push(data.url);
              } else {
                  toast.error(`文件 ${file.name} 上传失败`);
              }
          }
          setReferenceImages(newImages);
      } catch (error) {
          console.error('Upload error:', error);
          toast.error('上传失败');
      } finally {
          setIsUploading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
      }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
        await handleUploadFiles(Array.from(e.target.files));
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const items = e.clipboardData.items;
      const files: File[] = [];
      
      for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
              const file = items[i].getAsFile();
              if (file) files.push(file);
          }
      }

      if (files.length > 0) {
          e.preventDefault();
          await handleUploadFiles(files);
      }
  };

  const removeImage = (index: number) => {
      const newImages = [...referenceImages];
      newImages.splice(index, 1);
      setReferenceImages(newImages);
  };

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
        const baseRes = parseInt(resolution);
        let width = baseRes, height = baseRes;
        
        if (ratio === '16:9') { width = baseRes; height = Math.round(baseRes * 9 / 16); }
        else if (ratio === '9:16') { width = Math.round(baseRes * 9 / 16); height = baseRes; }
        else if (ratio === '4:3') { width = baseRes; height = Math.round(baseRes * 3 / 4); }
        else if (ratio === '3:4') { width = Math.round(baseRes * 3 / 4); height = baseRes; }
        else if (ratio === '3:2') { width = baseRes; height = Math.round(baseRes * 2 / 3); }
        
        width = Math.round(width / 2) * 2;
        height = Math.round(height / 2) * 2;

        const selectedConfig = providers.find(p => p.id === provider);
        
        const configData = {
            configId: provider,
            provider: selectedConfig?.provider,
            name: selectedConfig?.name,
            model,
            width,
            height,
            ratio,
            resolution: baseRes,
            count: parseInt(count),
            referenceImages // Add reference images to config
        };

        const payload = {
            projectId,
            parentId: parentId || null,
            prompt,
            config: configData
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
        
        const node: VersionNode = {
            id: newVersion.id,
            parentId: newVersion.parentId,
            prompt: newVersion.prompt,
            promptPreview: newVersion.prompt,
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
        
        useVersionStore.getState().selectVersion(node.id);
        
    } catch (error: unknown) {
        console.error(error);
        toast.error('创建失败，请重试');
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] p-0 overflow-hidden bg-background border-border shadow-2xl rounded-xl gap-0 [&>button]:hidden">
        <DialogTitle className="sr-only">
            {parentId ? '新建子分支' : '新建主分支'}
        </DialogTitle>
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                {parentId ? <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span>新建子分支</span> : <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500"></span>新建主分支</span>}
            </h3>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
            </button>
        </div>

        <div className="p-4 space-y-4">
            {/* Prompt Input Area with Integrated Uploads */}
            <div className="relative border rounded-xl bg-card focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all shadow-sm">
                <textarea 
                    ref={textareaRef}
                    className="w-full min-h-[120px] max-h-[400px] p-4 bg-transparent border-none resize-none focus:outline-none text-sm leading-relaxed placeholder:text-muted-foreground/60 overflow-y-auto"
                    placeholder="在这里输入提示词..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onPaste={handlePaste}
                    rows={4}
                />
                
                {/* Image Previews */}
                {referenceImages.length > 0 && (
                    <div className="px-4 pb-4 flex gap-3 flex-wrap">
                        {referenceImages.map((img, idx) => (
                            <div key={idx} className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted cursor-zoom-in" onClick={() => setPreviewImage(img)}>
                                <Image src={img} alt={`ref-${idx}`} fill className="object-cover" />
                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        removeImage(idx);
                                    }}
                                    className="absolute top-1 right-1 bg-black/50 hover:bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-all"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Toolbar */}
                <div className="flex items-center justify-between px-3 py-2 border-t bg-muted/10 rounded-b-xl">
                    <div className="flex items-center gap-2">
                        <button 
                            className="p-2 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors flex items-center gap-2 text-xs font-medium"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={referenceImages.length >= 4 || isUploading}
                            title="上传参考图 (最多4张)"
                        >
                            {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                            <span>参考图 {referenceImages.length}/4</span>
                        </button>
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            className="hidden" 
                            accept="image/*" 
                            multiple 
                            onChange={handleFileSelect}
                        />
                        <div className="h-4 w-[1px] bg-border mx-1"></div>
                         <button 
                            className="p-2 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                            title="优化提示词"
                            onClick={() => toast.info('AI优化功能开发中...')}
                        >
                            <Sparkles className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="flex items-center gap-2">
                        <button 
                             className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 px-2 py-1 rounded hover:bg-muted"
                             onClick={async () => {
                                try {
                                    const text = await navigator.clipboard.readText();
                                    setPrompt(text);
                                } catch {
                                    toast.error('无法读取剪贴板');
                                }
                            }}
                        >
                            <Clipboard className="w-3 h-3" />
                            粘贴
                        </button>
                    </div>
                </div>
            </div>

            {/* Inline Controls */}
            <div className="flex flex-wrap gap-3">
                {/* Provider Select */}
                <div className="flex-1 min-w-[140px]">
                     <Select value={provider} onValueChange={setProvider}>
                        <SelectTrigger className="h-9 text-xs bg-muted/30 border-input">
                            <span className="text-muted-foreground mr-2">服务商:</span>
                            <SelectValue placeholder="选择" />
                        </SelectTrigger>
                        <SelectContent>
                            {providers.map(p => (
                                <SelectItem key={p.id} value={p.id} className="text-xs">{p.name || p.provider}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Model Select */}
                <div className="flex-[1.5] min-w-[180px]">
                    <Select value={model} onValueChange={setModel} disabled={!provider}>
                        <SelectTrigger className="h-9 text-xs bg-muted/30 border-input">
                            <span className="text-muted-foreground mr-2">模型:</span>
                            <SelectValue placeholder="选择模型" />
                        </SelectTrigger>
                        <SelectContent>
                            {availableModels.map(m => (
                                <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Ratio Select */}
                 <div className="w-[110px]">
                    <Select value={ratio} onValueChange={setRatio}>
                        <SelectTrigger className="h-9 text-xs bg-muted/30 border-input">
                            <SelectValue placeholder="比例" />
                        </SelectTrigger>
                        <SelectContent>
                            {['1:1', '16:9', '9:16', '4:3', '3:4', '3:2'].map(r => (
                                <SelectItem key={r} value={r} className="text-xs">{r}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Resolution Select */}
                 <div className="w-[120px]">
                    <Select value={resolution} onValueChange={setResolution}>
                        <SelectTrigger className="h-9 text-xs bg-muted/30 border-input">
                            <SelectValue placeholder="分辨率" />
                        </SelectTrigger>
                        <SelectContent>
                             <SelectItem value="800" className="text-xs">800px (快)</SelectItem>
                             <SelectItem value="1024" className="text-xs">1024px (标)</SelectItem>
                             <SelectItem value="2048" className="text-xs">2048px (高)</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-muted/30 border-t flex justify-end gap-2 items-center">
            {readOnly && <span className="text-xs text-red-500 mr-auto">游客模式无法创建版本</span>}
            <button 
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-muted-foreground hover:bg-muted transition-colors"
            >
                取消
            </button>
            <button 
                onClick={handleSubmit}
                disabled={isSubmitting || readOnly}
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-sm flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {isSubmitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                {parentId ? '生成子版本' : '生成新版本'}
            </button>
        </div>
      </DialogContent>
    </Dialog>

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

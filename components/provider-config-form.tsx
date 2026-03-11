import React, { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { AIConfig } from "@prisma/client"
import { Loader2, Save, Eye, EyeOff, RotateCw, CheckCircle2, GripVertical, Trash2 } from "lucide-react"
import { mutate } from "swr"
import { toast } from "sonner"
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  type DraggableAttributes,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { ProviderType, PROVIDERS } from "./settings-sidebar"
import { Wrench } from "lucide-react"
import { getModelCapabilities } from "@/lib/model-capabilities"

function formatImg2ImgLabel(provider: string, model: string) {
  const caps = getModelCapabilities({ provider, model })
  if (!caps.supportsImg2Img) return "图生图: 不支持"
  if (caps.maxReferenceImages > 0) return `图生图: 支持(≤${caps.maxReferenceImages}张参考图)`
  return "图生图: 支持"
}

const configSchema = z.object({
  name: z.string().optional(),
  apiKey: z.string().min(1, "API Key 不能为空"),
  models: z.array(z.string()).min(1, "请至少选择一个模型"),
  baseUrl: z.string().url("请输入有效的 URL"),
  isDefault: z.boolean().optional(),
})

type ConfigFormValues = z.infer<typeof configSchema>

interface ProviderConfigFormProps {
  providerId: ProviderType
  config?: AIConfig | null
  customId?: string // If editing a custom provider
}

interface SortableItemProps {
  id: string
  children: (args: { attributes: DraggableAttributes; listeners: unknown }) => React.ReactNode
}

function SortableItem({ id, children }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} className="relative group">
      <div className="pl-2 pr-2 py-1 h-full flex items-center w-full">
        {children({ attributes, listeners })}
      </div>
    </div>
  )
}

import { ConfirmDialog } from "@/components/confirm-dialog"

export function ProviderConfigForm({ providerId, config, customId }: ProviderConfigFormProps) {
  const [showApiKey, setShowApiKey] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [availableModels, setAvailableModels] = useState<string[]>([])
  const [isLoadingModels, setIsLoadingModels] = useState(false)
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

  const isCustomNew = providerId === "custom_new"
  const isCustomEdit = !!customId
  const isCustom = isCustomNew || isCustomEdit || providerId === "custom"
  const isNew = isCustomNew || (providerId === "custom" && !config)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (active.id !== over?.id) {
      setAvailableModels((items) => {
        const oldIndex = items.indexOf(active.id as string)
        const newIndex = items.indexOf(over?.id as string)
        return arrayMove(items, oldIndex, newIndex)
      })
    }
  }

  const providerInfo = isCustom 
    ? { name: config?.name || "自定义服务商", icon: Wrench }
    : PROVIDERS.find(p => p.id === providerId)

  const form = useForm<z.infer<typeof configSchema>>({
    resolver: zodResolver(configSchema),
    defaultValues: {
      name: config?.name || "",
      apiKey: config?.apiKey || "",
      models: (config?.models as string[]) || [],
      baseUrl: config?.baseUrl || "",
      isDefault: config?.isDefault || false,
    },
  })

  // Update form when config or provider changes
  useEffect(() => {
    // Reset state first to avoid stale data
    setAvailableModels([]);
    
    const cacheKey = `promptree_model_cache_${providerId}`;
    const cachedData = localStorage.getItem(cacheKey);
    let cachedModels: string[] = [];

    if (cachedData) {
        try {
            const parsed = JSON.parse(cachedData);
            // Check if cache is valid (5 minutes)
            if (parsed.timestamp && Date.now() - parsed.timestamp < 5 * 60 * 1000 && Array.isArray(parsed.models)) {
                cachedModels = parsed.models.map((m: { id: string }) => m.id);
            }
        } catch (e) {
            console.error("Failed to parse cached models", e);
        }
    }

    if (config) {
      let savedModels: string[] = []
      if (Array.isArray(config.models)) {
        savedModels = config.models as string[]
      }

      form.reset({
        name: config.name || "",
        apiKey: config.apiKey,
        models: savedModels,
        baseUrl: config.baseUrl || "",
        isDefault: config.isDefault,
      })
      
      // If we have valid cached models, use them. Otherwise show saved models.
      // We don't merge blindly anymore to respect the "only show available" logic, 
      // but we should ensure selected models are visible.
      const combined = Array.from(new Set([...savedModels, ...cachedModels]));
      setAvailableModels(combined.length > 0 ? combined : savedModels);
      
    } else {
      // New config setup
      let defaultBaseUrl = ""
      let defaultModels: string[] = []
      
      if (isCustomNew) {
        defaultBaseUrl = "https://api.openai.com/v1"
        defaultModels = []
      } else {
        switch (providerId) {
            case "openai":
            defaultBaseUrl = "https://api.openai.com/v1"
            defaultModels = ["dall-e-3", "dall-e-2"]
            break
            case "siliconflow":
            defaultBaseUrl = "https://api.siliconflow.cn/v1"
            defaultModels = ["stabilityai/stable-diffusion-3-5-large", "black-forest-labs/FLUX.1-dev", "stabilityai/stable-diffusion-xl-base-1.0"]
            break
            case "anthropic":
            defaultBaseUrl = "https://api.anthropic.com/v1"
            break
            case "gemini":
            defaultBaseUrl = "https://generativelanguage.googleapis.com/v1beta"
            break
            case "grsai":
            defaultBaseUrl = "https://grsai.dakka.com.cn"
            defaultModels = ["nano-banana-fast"]
            break
            case "jimeng":
            defaultBaseUrl = "https://ark.cn-beijing.volces.com/api/v3"
            defaultModels = []
            break
            case "aiping":
            defaultBaseUrl = "https://aiping.cn/api/v1"
            defaultModels = ["Doubao-Seedream-4.0", "stable-diffusion-3.5-large", "black-forest-labs/FLUX.1-schnell"]
            break
        }
      }

      form.reset({
        name: "",
        apiKey: "",
        models: defaultModels.length > 0 ? [defaultModels[0]] : [],
        baseUrl: defaultBaseUrl,
        isDefault: false,
      })
      
      const combined = Array.from(new Set([...defaultModels, ...cachedModels]));
      setAvailableModels(combined);
    }
  }, [config, providerId, form, isCustomNew])


  const handleDelete = async () => {
    if (!config?.id) return
    try {
      const res = await fetch(`/api/configs/${config.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete config")
      
      toast.success("已删除自定义服务商")
      mutate("/api/configs")
      // Redirect to default provider
      window.location.href = '/settings'
    } catch (error) {
      console.error("Delete failed:", error)
      toast.error("删除失败，请重试")
    }
  }

  const onSubmit = async (values: ConfigFormValues) => {
    if (isCustom && (!values.name || !values.name.trim())) {
      toast.error("请填写服务商名称")
      return
    }
    setIsSubmitting(true)
    try {
      // Sort selected models according to availableModels order to preserve user's drag order
      const missingModels = values.models.filter(m => !availableModels.includes(m));
      const sortedModels = [
          ...availableModels.filter(m => values.models.includes(m)),
          ...missingModels
      ];

      const payload = {
        name: values.name,
        provider: isCustom ? "custom" : providerId, 
        apiKey: values.apiKey,
        baseUrl: values.baseUrl,
        models: sortedModels,
        isDefault: values.isDefault,
      }

      const url = config ? `/api/configs/${config.id}` : "/api/configs"
      const method = config ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error || "保存失败，请检查配置")
      }

      mutate("/api/configs")
      toast.success("配置已保存")
    } catch (error) {
      console.error(error)
      toast.error("保存失败，请重试")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleTestConnection = async () => {
    const values = form.getValues()
    if (!values.apiKey || !values.baseUrl) {
        toast.error("请先填写 API Key 和 Base URL");
        return;
    }

    setIsTesting(true)
    try {
        // We can reuse the generate API with a dummy prompt or verify endpoint if available.
        // Or implement a specific /api/test-connection endpoint.
        // For now, let's try to list models if possible, or just check connectivity.
        // Many image providers don't have a standard "list models" endpoint that is consistent.
        // But OpenAI compatible ones usually have /v1/models.
        
        // Let's implement a simple check via client-side fetch to the proxy/base url? 
        // No, CORS issues. Should go through server.
        // Let's assume we implement a server-side check.
        
        // For now, let's simulate a check or try to fetch models if it's an OpenAI compatible endpoint.
        
        const res = await fetch('/api/test-connection', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                apiKey: values.apiKey,
                baseUrl: values.baseUrl,
                provider: providerId
            })
        });

        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "连接测试失败");
        }
        
        toast.success("连接测试成功！");

    } catch (error: unknown) {
        console.error(error);
        const message = error instanceof Error ? error.message : "连接失败";
        toast.error(`连接失败: ${message}`);
    } finally {
        setIsTesting(false)
    }
  }

  const handleLoadModels = async () => {
      const values = form.getValues();
      if (!values.apiKey || !values.baseUrl) {
          toast.error("请先填写 API Key 和 Base URL");
          return;
      }
      
      // Debounce check (simple version via isLoading)
      if (isLoadingModels) return;

      setIsLoadingModels(true);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

      try {
          // Attempt to fetch models from /v1/models
          const res = await fetch('/api/test-connection?action=list_models', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                apiKey: values.apiKey,
                baseUrl: values.baseUrl,
                provider: providerId
            }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
            const data = await res.json().catch(() => null);
            throw new Error(data?.error || "无法获取模型列表");
        }
        
        const data: unknown = await res.json();
        
        if (data && typeof data === "object" && "models" in data && Array.isArray((data as { models?: unknown }).models)) {
            const modelsValue = (data as { models?: unknown }).models;
            const rawModels = Array.isArray(modelsValue)
                ? modelsValue.filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
                : [];
            
            const imageModels = rawModels.filter((m): m is Record<string, unknown> & { id: string } => {
                const idValue = m.id;
                if (typeof idValue !== 'string' || idValue.length === 0) return false;

                const capabilitiesValue = m.capabilities;
                const imageGeneration =
                    capabilitiesValue &&
                    typeof capabilitiesValue === 'object' &&
                    'image_generation' in capabilitiesValue &&
                    (capabilitiesValue as { image_generation?: unknown }).image_generation === true;

                if (imageGeneration) return true;
                if (m.model_type === 'image') return true;
                
                const id = idValue.toLowerCase();
                const keywords = [
                    'dall-e', 'dalle', 
                    'diffusion', 'stable-diffusion', 'sdxl', 'sd3', 'flux', 
                    'midjourney', 'mj',
                    'image', 'paint', 'draw', 'art', 'picture', 
                    'vision', 
                    'nano-banana',
                    // New models from screenshot
                    'doubao', 'seedream',
                    'kling',
                    'kolors',
                    'qwen-image', 'qwen-vl',
                    'wan', 'wan2.5',
                    'hunyuan', 'hunyuanimage',
                    'glm-image',
                    'cogview',
                    'jimeng',
                    '即梦'
                ];
                
                if (id.includes('embedding') || id.includes('text-embedding')) return false;
                if (id.includes('gpt-') && !id.includes('vision') && !id.includes('image')) return false; 
                
                return keywords.some(k => id.includes(k));
            });

            if (imageModels.length === 0) {
                toast.warning("未找到可用的图像生成模型");
                setAvailableModels([]); // Or keep previous? Requirement implies update list.
                // If user has manually added models, maybe keep them? 
                // Requirement 6: "Update available models list, allow user to select new"
                // So we replace it.
            } else {
                const modelIds = imageModels.map(m => m.id);
                // Dedup
                const uniqueIds = Array.from(new Set(modelIds));
                
                setAvailableModels(uniqueIds);
                toast.success(`找到 ${uniqueIds.length} 个可用模型`);
                
                // Cache
                const cacheKey = `promptree_model_cache_${providerId}`;
                const cacheData = {
                    models: imageModels.map(m => ({ id: m.id, name: m.id })), // Store minimal info
                    timestamp: Date.now()
                };
                localStorage.setItem(cacheKey, JSON.stringify(cacheData));
            }

        } else {
            toast.warning("API 连接成功但未返回标准模型列表");
        }

      } catch (error: unknown) {
          if (error instanceof Error && error.name === 'AbortError') {
              toast.error("加载模型超时，请检查网络或代理设置");
          } else {
              console.error(error);
              const message = error instanceof Error ? error.message : "加载模型失败";
              toast.error(`加载模型失败: ${message}`);
          }
      } finally {
          setIsLoadingModels(false);
          clearTimeout(timeoutId);
      }
  }

  const Icon = providerInfo?.icon || Save

  return (
    <div className="flex-1 p-4 md:p-8 h-full flex flex-col">
      <Form {...form}>
        <div className="max-w-3xl mx-auto space-y-6 md:space-y-8 flex-1 w-full pb-20">
          {/* Header */}
          <div className="flex flex-row items-center justify-between mb-8">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-blue-50 rounded-xl">
                <Icon className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{providerInfo?.name}</h1>
              </div>
            </div>

            <FormField
              control={form.control}
              name="isDefault"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-2 space-y-0 whitespace-nowrap bg-muted/30 px-3 py-2 rounded-lg border border-border/50">
                  <FormLabel className="text-sm font-medium cursor-pointer text-muted-foreground">
                    设为默认
                  </FormLabel>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      className="data-[state=checked]:bg-blue-600"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 flex-1 flex flex-col">
            {isCustom && (
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-semibold text-muted-foreground/80">服务商名称</FormLabel>
                    <FormControl>
                      <Input placeholder="输入自定义服务商名称" {...field} className="bg-card h-12 text-base" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground/80 hidden">接口设置</h3>
                <Card className="border-border/50 shadow-sm bg-card/50">
                    <CardContent className="p-6 space-y-6">
                        <FormField
                            control={form.control}
                            name="baseUrl"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="flex items-center gap-2 text-base font-medium">
                                        <div className="p-1 rounded bg-blue-50 text-blue-600">
                                            <RotateCw className="w-4 h-4" />
                                        </div>
                                        API 代理地址 (Base URL)
                                    </FormLabel>
                                    <FormControl>
                                        <Input placeholder="https://api.example.com/v1" {...field} className="bg-muted/30 border-border/50 h-12 text-base mt-2" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="apiKey"
                            render={({ field }) => (
                                <FormItem>
                                    <div className="flex items-center justify-between">
                                        <FormLabel className="flex items-center gap-2 text-base font-medium">
                                            <div className="p-1 rounded bg-blue-50 text-blue-600">
                                                <CheckCircle2 className="w-4 h-4" />
                                            </div>
                                            API 密钥
                                        </FormLabel>
                                        <a href="#" className="text-xs text-blue-500 hover:text-blue-600 font-medium">哪里可以找到？</a>
                                    </div>
                                    <div className="relative mt-2">
                                        <FormControl>
                                            <Input
                                                type={showApiKey ? "text" : "password"}
                                                placeholder="sk-..."
                                                {...field}
                                                className="pr-10 bg-muted/30 border-border/50 h-12 text-base"
                                            />
                                        </FormControl>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                                            onClick={() => setShowApiKey(!showApiKey)}
                                        >
                                            {showApiKey ? (
                                                <EyeOff className="h-4 w-4 text-muted-foreground" />
                                            ) : (
                                                <Eye className="h-4 w-4 text-muted-foreground" />
                                            )}
                                        </Button>
                                    </div>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </CardContent>
                </Card>
            </div>

            <div className="space-y-4 flex-1">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-muted-foreground/80">可用模型</h3>
                    <Button 
                        type="button" 
                        variant="secondary" 
                        size="sm" 
                        onClick={handleLoadModels} 
                        disabled={isLoadingModels}
                        className="bg-blue-50 text-blue-600 hover:bg-blue-100 border-none h-8 px-3 text-xs font-medium"
                    >
                        {isLoadingModels ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <RotateCw className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        加载模型
                    </Button>
                </div>

                <Card className="border-border/50 shadow-sm bg-card/50 overflow-hidden flex-1 min-h-[300px]">
                    <CardContent className="p-0 h-full overflow-y-auto">
                        {availableModels.length === 0 ? (
                            <div className="p-8 text-center text-muted-foreground text-sm">
                                暂无可用模型，请先填写配置并点击加载模型
                            </div>
                        ) : (
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext 
                                    items={availableModels}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <div className="flex flex-col divide-y divide-border/30">
                                        {availableModels.map((model) => (
                                            <SortableItem key={model} id={model}>
                                                {({ attributes, listeners }) => (
                                                    <FormField
                                                        key={model}
                                                        control={form.control}
                                                        name="models"
                                                        render={({ field }) => {
                                                            const isChecked = field.value?.includes(model);
                                                            return (
                                                                <FormItem
                                                                    className="w-full flex flex-row items-center space-x-4 space-y-0 p-4 hover:bg-muted/30 transition-colors"
                                                                >
                                                                    <div 
                                                                        {...attributes} 
                                                                        {...(listeners && typeof listeners === 'object' ? (listeners as Record<string, unknown>) : {})}
                                                                        className="p-2 rounded-lg bg-muted/50 text-muted-foreground/70 cursor-grab active:cursor-grabbing touch-none"
                                                                    >
                                                                        <GripVertical className="w-4 h-4" />
                                                                    </div>
                                                                    
                                                                    <FormControl>
                                                                        <Checkbox
                                                                            checked={isChecked}
                                                                            onCheckedChange={(checked) => {
                                                                                return checked
                                                                                    ? field.onChange([...field.value, model])
                                                                                    : field.onChange(
                                                                                        field.value?.filter(
                                                                                            (value) => value !== model
                                                                                        )
                                                                                    )
                                                                            }}
                                                                            className="w-5 h-5 border-2 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                                                                        />
                                                                    </FormControl>
                                                                    
                                                                    <div className="flex-1 flex flex-col cursor-pointer" onClick={() => {
                                                                        // Toggle checkbox when clicking text area
                                                                        const checked = !isChecked;
                                                                        if (checked) {
                                                                            field.onChange([...field.value, model])
                                                                        } else {
                                                                            field.onChange(
                                                                                field.value?.filter(
                                                                                    (value) => value !== model
                                                                                )
                                                                            )
                                                                        }
                                                                    }}>
                                                                        <FormLabel className="font-semibold text-base cursor-pointer break-all select-none text-foreground">
                                                                            {model}
                                                                        </FormLabel>
                                                                        <FormDescription className="text-xs mt-0.5">
                                                                            {model.includes('gpt-4') ? '最新全能模型' : 
                                                                            model.includes('dall-e') ? '图像生成模型' : 
                                                                            model.includes('turbo') ? '高性能、大窗口' : '标准模型'}
                                                                            <span className="ml-2 text-muted-foreground">
                                                                              {formatImg2ImgLabel(providerId, model)}
                                                                            </span>
                                                                        </FormDescription>
                                                                    </div>
                                                                </FormItem>
                                                            )
                                                        }}
                                                    />
                                                )}
                                            </SortableItem>
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        )}
                    </CardContent>
                </Card>
            </div>

            <div className="flex items-center gap-3 pt-4 border-t border-border/50 md:border-0 md:py-0">
                <Button 
                    type="button" 
                    variant="outline" 
                    className="flex-1 border-blue-200 text-blue-600 hover:bg-blue-50 hover:text-blue-700 h-11"
                    onClick={handleTestConnection}
                    disabled={isTesting}
                >
                    {isTesting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                    )}
                    测试连接
                </Button>
                
                <Button 
                    type="button" 
                    variant="ghost" 
                    className="flex-1 bg-muted/50 hover:bg-muted h-11"
                    onClick={() => setIsResetDialogOpen(true)}
                >
                    重置
                </Button>
                
                {isCustom && !isNew && (
                    <Button 
                        type="button" 
                        variant="ghost" 
                        className="flex-1 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 h-11"
                        onClick={() => setIsDeleteDialogOpen(true)}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                )}
                
                <Button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white h-11 shadow-md shadow-blue-200"
                >
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    保存更改
                </Button>
            </div>

          </form>
        </div>
      </Form>
      
      <ConfirmDialog
        open={isResetDialogOpen}
        onOpenChange={setIsResetDialogOpen}
        title="确认重置配置"
        description="这将清除当前表单中的所有修改，恢复到最后一次保存的状态。此操作无法撤销。"
        onConfirm={() => form.reset()}
        confirmText="确认重置"
        variant="destructive"
      />
      
      <ConfirmDialog 
        open={isDeleteDialogOpen} 
        onOpenChange={setIsDeleteDialogOpen}
        title="删除服务商"
        description="确定要删除这个自定义服务商吗？此操作无法撤销。"
        onConfirm={handleDelete}
        confirmText="删除"
        variant="destructive"
      />
    </div>
  )
}

import React, { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { AIConfig } from "@prisma/client"
import { Loader2, Save, Eye, EyeOff, RotateCw, CheckCircle2, X } from "lucide-react"
import { mutate } from "swr"
import { toast } from "sonner"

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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { ProviderType, PROVIDERS } from "./settings-sidebar"

const configSchema = z.object({
  apiKey: z.string().min(1, "API Key 不能为空"),
  models: z.array(z.string()).min(1, "请至少选择一个模型"),
  baseUrl: z.string().url("请输入有效的 URL"),
  isDefault: z.boolean().optional(),
})

type ConfigFormValues = z.infer<typeof configSchema>

interface ProviderConfigFormProps {
  providerId: ProviderType
  config?: AIConfig | null
}

export function ProviderConfigForm({ providerId, config }: ProviderConfigFormProps) {
  const [showApiKey, setShowApiKey] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [availableModels, setAvailableModels] = useState<string[]>([])
  const [isLoadingModels, setIsLoadingModels] = useState(false)

  const providerInfo = PROVIDERS.find(p => p.id === providerId)

  const form = useForm<ConfigFormValues>({
    resolver: zodResolver(configSchema),
    defaultValues: {
      apiKey: "",
      models: [],
      baseUrl: "",
      isDefault: false,
    },
  })

  // Update form when config or provider changes
  useEffect(() => {
    // Reset state first to avoid stale data
    setAvailableModels([]);
    
    const cachedModels = localStorage.getItem(`promptree_available_models_${providerId}`);
    let parsedCachedModels: string[] = [];
    if (cachedModels) {
        try {
            parsedCachedModels = JSON.parse(cachedModels);
        } catch (e) {
            console.error("Failed to parse cached models", e);
        }
    }

    if (config) {
      let savedModels: string[] = []
      try {
        const parsedModels = config.models as string[]
        if (Array.isArray(parsedModels)) {
          savedModels = parsedModels
        }
      } catch (e) {
        console.error("Failed to parse models", e)
      }

      form.reset({
        apiKey: config.apiKey,
        models: savedModels,
        baseUrl: config.baseUrl,
        isDefault: config.isDefault,
      })
      
      // Merge saved models with cached models
      const uniqueModels = Array.from(new Set([...savedModels, ...parsedCachedModels]));
      setAvailableModels(uniqueModels.length > 0 ? uniqueModels : savedModels);
      
    } else {
      // New config setup
      let defaultBaseUrl = ""
      let defaultModels: string[] = []
      
      switch (providerId) {
        case "openai":
          defaultBaseUrl = "https://api.openai.com/v1"
          defaultModels = ["dall-e-3", "dall-e-2"]
          break
        case "anthropic":
          defaultBaseUrl = "https://api.anthropic.com/v1"
          // defaultModels = [] 
          break
        case "gemini":
          defaultBaseUrl = "https://generativelanguage.googleapis.com/v1beta"
          // defaultModels = []
          break
      }

      form.reset({
        apiKey: "",
        models: [], 
        baseUrl: defaultBaseUrl,
        isDefault: false,
      })
      
      const uniqueModels = Array.from(new Set([...defaultModels, ...parsedCachedModels]));
      setAvailableModels(uniqueModels);
    }
  }, [config, providerId, form])


  const onSubmit = async (values: ConfigFormValues) => {
    setIsSubmitting(true)
    try {
      const payload = {
        provider: providerId, // Save the ID (e.g. "openai") not the name
        apiKey: values.apiKey,
        baseUrl: values.baseUrl,
        models: values.models,
        isDefault: values.isDefault,
      }

      if (providerId === 'custom') {
          // payload.provider = "custom"
      }

      const url = config ? `/api/configs/${config.id}` : "/api/configs"
      const method = config ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) throw new Error("Failed to save config")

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

    } catch (error: any) {
        console.error(error);
        toast.error(`连接失败: ${error.message}`);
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
      
      setIsLoadingModels(true);
      try {
          // Attempt to fetch models from /v1/models
          // This requires a server-side proxy to avoid CORS and hide keys if needed, 
          // but we can reuse the test-connection endpoint or create a new one.
          // Let's use the same /api/test-connection but expect it to return models.
          
          const res = await fetch('/api/test-connection?action=list_models', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                apiKey: values.apiKey,
                baseUrl: values.baseUrl,
                provider: providerId
            })
        });

        if (!res.ok) throw new Error("无法获取模型列表");
        
        const data = await res.json();
        if (Array.isArray(data.models)) {
            // Filter only likely image models? Or let user decide.
            // For now, let's just take them all.
            const newModels = data.models.map((m: any) => m.id);
            const uniqueModels = Array.from(new Set([...availableModels, ...newModels]));
            setAvailableModels(uniqueModels);
            localStorage.setItem(`promptree_available_models_${providerId}`, JSON.stringify(uniqueModels));
            toast.success(`成功加载 ${newModels.length} 个模型`);
        } else {
            toast.warning("API 连接成功但未返回标准模型列表");
        }

      } catch (error: any) {
          console.error(error);
          toast.error(`加载模型失败: ${error.message}`);
      } finally {
          setIsLoadingModels(false);
      }
  }

  const Icon = providerInfo?.icon || Save

  return (
    <div className="flex-1 p-4 md:p-8 overflow-y-auto h-full">
      <div className="max-w-3xl mx-auto space-y-6 md:space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <Icon className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{providerInfo?.name} 配置</h1>
              <p className="text-muted-foreground">
                管理 API 密钥和 {providerInfo?.name} 集成的模型默认设置。
              </p>
            </div>
          </div>
          {config && (
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1 px-3 py-1">
              <CheckCircle2 className="h-3 w-3" />
              已连接
            </Badge>
          )}
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            
            {/* Default Switch */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                <div className="space-y-1">
                  <CardTitle className="text-base">设为默认服务商</CardTitle>
                  <CardDescription>
                    将此服务商作为新提示词项目的默认选项。
                  </CardDescription>
                </div>
                <FormField
                  control={form.control}
                  name="isDefault"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-0 shadow-none border-none">
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardHeader>
            </Card>

            {/* Main Config */}
            <Card>
              <CardContent className="space-y-6 pt-6">
                
                <FormField
                  control={form.control}
                  name="baseUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>API 代理地址 (Base URL)</FormLabel>
                      <FormControl>
                        <Input placeholder="https://api.openai.com/v1" {...field} />
                      </FormControl>
                      <FormDescription>
                        仅在使用代理或自定义端点时更改此项。
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="apiKey"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex justify-between">
                        <FormLabel>API 密钥 (API Key)</FormLabel>
                        <a href="#" className="text-xs text-primary hover:underline">在哪里找到这个？</a>
                      </div>
                      <FormControl>
                        <div className="relative">
                          <Input 
                            type={showApiKey ? "text" : "password"} 
                            placeholder="sk-..." 
                            className="pr-10"
                            {...field} 
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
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
                      </FormControl>
                      <FormDescription>
                        您的密钥已加密并安全存储。
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="models"
                  render={() => (
                    <FormItem>
                      <div className="flex items-center justify-between mb-4">
                        <FormLabel className="text-base">可用模型</FormLabel>
                        <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="gap-2"
                            onClick={handleLoadModels}
                            disabled={isLoadingModels}
                        >
                            {isLoadingModels ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
                            加载模型
                        </Button>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-4 border border-border min-h-[100px] max-h-[300px] overflow-y-auto">
                          {availableModels.length === 0 ? (
                              <div className="text-center text-muted-foreground py-8 text-sm">
                                  暂无模型，请点击上方“加载模型”按钮或手动添加
                              </div>
                          ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {availableModels.map((model) => (
                                      <FormField
                                          key={model}
                                          control={form.control}
                                          name="models"
                                          render={({ field }) => {
                                              return (
                                                  <FormItem
                                                      key={model}
                                                      className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-3 bg-card"
                                                  >
                                                      <FormControl>
                                                          <Checkbox
                                                              checked={field.value?.includes(model)}
                                                              onCheckedChange={(checked) => {
                                                                  return checked
                                                                      ? field.onChange([...field.value, model])
                                                                      : field.onChange(
                                                                          field.value?.filter(
                                                                              (value) => value !== model
                                                                          )
                                                                      )
                                                              }}
                                                          />
                                                      </FormControl>
                                                      <FormLabel className="font-normal cursor-pointer flex-1">
                                                          {model}
                                                      </FormLabel>
                                                  </FormItem>
                                              )
                                          }}
                                      />
                                  ))}
                              </div>
                          )}
                      </div>
                      <FormDescription>
                          选中的模型将出现在创建版本时的下拉菜单中。
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex items-center justify-between pt-4 border-t">
                  <div className="flex gap-2">
                    <Button 
                        type="button" 
                        variant="outline" 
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
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="ghost" onClick={() => form.reset()}>
                      取消
                    </Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      保存更改
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

          </form>
        </Form>
      </div>
    </div>
  )
}

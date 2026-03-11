"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { toast } from "sonner"
import { AIConfig } from "@prisma/client"
import { 
  Bot, 
  Sparkles, 
  Image as ImageIcon, 
  Cpu, 
  MessageSquare, 
  Palette, 
  Cloud, 
  Waves,
  Wrench,
  ShieldCheck,
  LogOut,
  Plus,
  CheckCircle2
} from "lucide-react"
import { useRouter } from "next/navigation"

export type ProviderType = "openai" | "gemini" | "grsai" | "jimeng" | "midjourney" | "stability" | "anthropic" | "dalle" | "azure" | "siliconflow" | "aiping" | "custom" | "custom_new"
export type SettingsTab = "security" | ProviderType | string

interface SettingsSidebarProps {
  selectedTab: SettingsTab
  onSelect: (tab: SettingsTab) => void
  customConfigs?: AIConfig[]
  configuredProviders?: string[]
}

export const PROVIDERS: { id: ProviderType; name: string; icon: React.ElementType }[] = [
  { id: "openai", name: "OpenAI", icon: Bot },
  { id: "aiping", name: "AIPing", icon: Waves },
  { id: "siliconflow", name: "硅基流动", icon: Cpu },
  { id: "gemini", name: "Gemini", icon: Sparkles },
  { id: "grsai", name: "Grsai", icon: ImageIcon },
  { id: "jimeng", name: "即梦 (Jimeng)", icon: Palette },
  { id: "midjourney", name: "Midjourney", icon: ImageIcon },
  { id: "stability", name: "Stability AI", icon: Cpu },
  { id: "anthropic", name: "Anthropic", icon: MessageSquare },
  { id: "dalle", name: "DALL-E", icon: Palette },
  { id: "azure", name: "Azure OpenAI", icon: Cloud },
]

export function SettingsSidebar({ selectedTab, onSelect, customConfigs = [], configuredProviders = [] }: SettingsSidebarProps) {
  const router = useRouter()
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false)

  const isConfigured = (providerId: string) => {
    return configuredProviders.includes(providerId);
  }

  const handleLogout = () => {
    setIsLogoutDialogOpen(true)
  }

  const confirmLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" })
      router.push("/login")
      router.refresh()
    } catch (error) {
      console.error("Logout failed:", error)
      toast.error("退出失败，请重试")
    }
  }

  return (
    <div className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r bg-muted/10 flex flex-col md:flex-col overflow-x-hidden md:overflow-visible h-full md:h-full md:min-h-[calc(100vh-4rem)]">
      <div className="p-2 md:p-4 flex flex-col md:flex-col gap-1 md:gap-0 min-w-full md:min-w-0 flex-1">
        <h2 className="hidden md:block mb-2 px-2 text-sm font-semibold tracking-tight text-muted-foreground">
          通用
        </h2>
        <div className="flex md:flex-col space-x-1 md:space-x-0 md:space-y-1 md:mb-6">
          <Button
            variant={selectedTab === "security" ? "secondary" : "ghost"}
            className={cn(
              "justify-center md:justify-start gap-2 h-9 md:h-10 px-3 md:px-4 hidden md:flex",
              selectedTab === "security" && "bg-secondary text-secondary-foreground"
            )}
            onClick={() => onSelect("security")}
          >
            <ShieldCheck className="h-4 w-4" />
            <span className="hidden md:inline">安全设置</span>
            <span className="md:hidden">安全</span>
          </Button>
        </div>

        <h2 className="hidden md:block mb-2 px-2 text-sm font-semibold tracking-tight text-muted-foreground">
          服务提供商
        </h2>
        <div className="flex flex-col space-y-3">
          {PROVIDERS.map((provider) => {
            const Icon = provider.icon
            return (
              <Button
                key={provider.id}
                variant={selectedTab === provider.id ? "secondary" : "outline"}
                className={cn(
                  "justify-start gap-3 h-12 px-4 w-full shadow-sm hover:shadow-md transition-all border border-border/50",
                  selectedTab === provider.id ? "bg-primary/5 border-primary/20 hover:bg-primary/10" : "bg-card hover:bg-muted/50"
                )}
                onClick={() => onSelect(provider.id)}
              >
                <div className={cn("p-1.5 rounded-md", selectedTab === provider.id ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                    <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 text-left flex items-center justify-between min-w-0">
                    <span className={cn("font-medium truncate", selectedTab === provider.id ? "text-foreground" : "text-muted-foreground")}>{provider.name}</span>
                    {isConfigured(provider.id) && (
                      <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 ml-2" />
                    )}
                </div>
              </Button>
            )
          })}

          {/* Custom Providers List */}
          {customConfigs.map((config) => (
            <div key={config.id} className="relative group min-w-0">
              <Button
                variant={selectedTab === `custom_${config.id}` ? "secondary" : "outline"}
                className={cn(
                  "justify-start gap-3 h-12 px-4 w-full shadow-sm hover:shadow-md transition-all border border-border/50",
                  selectedTab === `custom_${config.id}` ? "bg-primary/5 border-primary/20 hover:bg-primary/10" : "bg-card hover:bg-muted/50"
                )}
                onClick={() => onSelect(`custom_${config.id}`)}
              >
                <div className={cn("p-1.5 rounded-md", selectedTab === `custom_${config.id}` ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                    <Wrench className="h-5 w-5" />
                </div>
                <div className="flex-1 text-left flex items-center justify-between min-w-0">
                    <span className={cn("font-medium truncate", selectedTab === `custom_${config.id}` ? "text-foreground" : "text-muted-foreground")}>{config.name || "自定义服务商"}</span>
                    {isConfigured(config.provider) && (
                       <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 ml-2" />
                    )}
                </div>
              </Button>
            </div>
          ))}

          {/* Add Custom Provider Button */}
          <div className="pt-4 mt-2">
            <Button
              variant="outline"
              className="w-full justify-center gap-2 h-12 border-dashed border-2 border-muted-foreground/20 text-muted-foreground hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all"
              onClick={() => onSelect("custom_new")}
            >
              <Plus className="h-4 w-4" />
              <span className="font-medium">自定义服务商</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="hidden md:block p-4 border-t mt-auto">
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" />
          退出登录
        </Button>
      </div>

      <ConfirmDialog 
        open={isLogoutDialogOpen} 
        onOpenChange={setIsLogoutDialogOpen}
        title="退出登录"
        description="确定要退出当前账户吗？"
        onConfirm={confirmLogout}
        confirmText="退出"
        variant="destructive"
      />
    </div>
  )
}

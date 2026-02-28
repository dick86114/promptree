"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { toast } from "sonner"
import { 
  Bot, 
  Sparkles, 
  Image as ImageIcon, 
  Cpu, 
  MessageSquare, 
  Palette, 
  Cloud, 
  Wrench,
  ShieldCheck,
  LogOut
} from "lucide-react"
import { useRouter } from "next/navigation"

export type ProviderType = "openai" | "gemini" | "midjourney" | "stability" | "anthropic" | "dalle" | "azure" | "custom"
export type SettingsTab = "security" | ProviderType

interface SettingsSidebarProps {
  selectedTab: SettingsTab
  onSelect: (tab: SettingsTab) => void
}

export const PROVIDERS: { id: ProviderType; name: string; icon: React.ElementType }[] = [
  { id: "openai", name: "OpenAI", icon: Bot },
  { id: "gemini", name: "Gemini", icon: Sparkles },
  { id: "midjourney", name: "Midjourney", icon: ImageIcon },
  { id: "stability", name: "Stability AI", icon: Cpu },
  { id: "anthropic", name: "Anthropic", icon: MessageSquare },
  { id: "dalle", name: "DALL-E", icon: Palette },
  { id: "azure", name: "Azure OpenAI", icon: Cloud },
  { id: "custom", name: "自定义服务商", icon: Wrench },
]

export function SettingsSidebar({ selectedTab, onSelect }: SettingsSidebarProps) {
  const router = useRouter()
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false)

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
    <div className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r bg-muted/10 flex flex-row md:flex-col overflow-x-auto md:overflow-visible h-auto md:h-full md:min-h-[calc(100vh-4rem)]">
      <div className="p-2 md:p-4 flex flex-row md:flex-col gap-1 md:gap-0 min-w-max md:min-w-0 flex-1">
        <h2 className="hidden md:block mb-2 px-2 text-sm font-semibold tracking-tight text-muted-foreground">
          通用
        </h2>
        <div className="flex md:flex-col space-x-1 md:space-x-0 md:space-y-1 md:mb-6">
          <Button
            variant={selectedTab === "security" ? "secondary" : "ghost"}
            className={cn(
              "justify-center md:justify-start gap-2 h-9 md:h-10 px-3 md:px-4",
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
        <div className="flex md:flex-col space-x-1 md:space-x-0 md:space-y-1">
          {PROVIDERS.map((provider) => {
            const Icon = provider.icon
            return (
              <Button
                key={provider.id}
                variant={selectedTab === provider.id ? "secondary" : "ghost"}
                className={cn(
                  "justify-center md:justify-start gap-2 h-9 md:h-10 px-3 md:px-4",
                  selectedTab === provider.id && "bg-secondary text-secondary-foreground"
                )}
                onClick={() => onSelect(provider.id)}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{provider.name}</span>
                <span className="md:hidden">{provider.name.split(' ')[0]}</span>
                {selectedTab === provider.id && (
                  <span className="hidden md:inline ml-auto text-[10px] text-muted-foreground">当前</span>
                )}
              </Button>
            )
          })}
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

"use client"

import { useState } from "react"
import useSWR from "swr"
import { AIConfig } from "@prisma/client"
import { SettingsSidebar, SettingsTab, ProviderType } from "@/components/settings-sidebar"
import { ProviderConfigForm } from "@/components/provider-config-form"
import { SecuritySettings } from "@/components/security-settings"
import { ShieldCheck, Server, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

const fetcher = (url: string) => fetch(url).then((res) => res.json())

export default function SettingsPage() {
  const { data: configs } = useSWR<AIConfig[]>("/api/configs", fetcher)
  const [selectedTab, setSelectedTab] = useState<SettingsTab>("openai")
  const [mobileView, setMobileView] = useState<"security" | "list" | "detail">("list")

  const configuredProviders = configs?.map(c => c.provider) || []

  const isCustomConfigTab = selectedTab.startsWith("custom_") && selectedTab !== "custom_new"

  // Handle mobile view change logic
  const handleMobileTabChange = (view: "security" | "list") => {
    setMobileView(view);
    if (view === "security") {
        setSelectedTab("security");
    } else {
        // When switching to list (Providers), if current tab is security, select default provider
        // If current tab is a provider, keep it selected but show list view first
        if (selectedTab === "security") {
            setSelectedTab("openai");
        }
    }
  };

  // Find the config for the selected provider
  const currentConfig = configs?.find(c => {
    if (isCustomConfigTab) {
      return c.id === selectedTab.replace("custom_", "")
    }
    return c.provider === selectedTab
  })

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-4rem)] overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden md:block h-full border-r bg-muted/10 w-64 shrink-0">
          <SettingsSidebar 
            selectedTab={selectedTab} 
            onSelect={setSelectedTab} 
            customConfigs={configs?.filter(c => c.provider === 'custom') || []}
            configuredProviders={configuredProviders}
          />
      </div>
      
      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto flex flex-col bg-muted/30 pb-16 md:pb-0">
        {/* Desktop View or Mobile Detail View */}
        <div className={`h-full ${mobileView === 'list' ? 'hidden md:block' : 'block'}`}>
            {/* Mobile Header for Detail View */}
            {mobileView === 'detail' && (
                <div className="md:hidden flex items-center p-4 border-b bg-background sticky top-0 z-10">
                    <Button variant="ghost" size="icon" onClick={() => setMobileView('list')} className="mr-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <span className="font-semibold">配置详情</span>
                </div>
            )}

            {selectedTab === "security" ? (
              <SecuritySettings />
            ) : (
              <ProviderConfigForm 
                key={selectedTab}
                providerId={isCustomConfigTab ? "custom" : selectedTab as ProviderType} 
                config={currentConfig} 
                customId={isCustomConfigTab ? selectedTab.replace("custom_", "") : undefined}
              />
            )}
        </div>

        {/* Mobile List View (Sidebar Content) */}
        <div className={`h-full overflow-y-auto ${mobileView === 'list' ? 'block md:hidden' : 'hidden'}`}>
            <SettingsSidebar 
                selectedTab={selectedTab} 
                onSelect={(tab) => {
                    setSelectedTab(tab);
                    if (tab === 'custom_new') {
                        setMobileView('detail');
                    } else if (tab !== 'security') {
                        setMobileView('detail');
                    }
                }} 
                customConfigs={configs?.filter(c => c.provider === 'custom') || []}
                configuredProviders={configuredProviders}
            />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-background border-t flex items-center justify-around z-50 pb-safe">
          <button 
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${mobileView === 'security' ? 'text-primary' : 'text-muted-foreground'}`}
            onClick={() => handleMobileTabChange('security')}
          >
             <ShieldCheck className="h-5 w-5" />
             <span className="text-[10px] font-medium">安全设置</span>
          </button>
          <button 
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${mobileView !== 'security' ? 'text-primary' : 'text-muted-foreground'}`}
            onClick={() => handleMobileTabChange('list')}
          >
             <Server className="h-5 w-5" />
             <span className="text-[10px] font-medium">服务商</span>
          </button>
      </div>
    </div>
  )
}

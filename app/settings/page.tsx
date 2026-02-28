"use client"

import { useState, useEffect } from "react"
import useSWR from "swr"
import { AIConfig } from "@prisma/client"
import { SettingsSidebar, SettingsTab, ProviderType } from "@/components/settings-sidebar"
import { ProviderConfigForm } from "@/components/provider-config-form"
import { SecuritySettings } from "@/components/security-settings"

const fetcher = (url: string) => fetch(url).then((res) => res.json())

export default function SettingsPage() {
  const { data: configs, error, isLoading } = useSWR<AIConfig[]>("/api/configs", fetcher)
  const [selectedTab, setSelectedTab] = useState<SettingsTab>("openai")

  // Find the config for the selected provider
  // We assume config.provider matches the ID (e.g. "openai")
  const currentConfig = configs?.find(c => c.provider === selectedTab)

  // Handle loading/error states if needed, but for settings it's often better to show the UI shell
  
  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-4rem)] overflow-hidden bg-background">
      <SettingsSidebar 
        selectedTab={selectedTab} 
        onSelect={setSelectedTab} 
      />
      
      <main className="flex-1 overflow-y-auto flex flex-col bg-muted/30">
        {selectedTab === "security" ? (
          <SecuritySettings />
        ) : (
          <ProviderConfigForm 
            providerId={selectedTab as ProviderType} 
            config={currentConfig} 
          />
        )}
      </main>
    </div>
  )
}

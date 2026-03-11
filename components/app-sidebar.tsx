"use client"

import type React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { LayoutDashboard, Settings, FolderKanban } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"

type SidebarProps = React.HTMLAttributes<HTMLDivElement>

export function AppSidebar({ className }: SidebarProps) {
  const pathname = usePathname()

  const routes = [
    {
      label: "项目",
      icon: FolderKanban,
      href: "/",
      active: pathname === "/",
    },
    {
      label: "设置",
      icon: Settings,
      href: "/settings",
      active: pathname === "/settings",
    },
  ]

  return (
    <div className={cn("pb-12 min-h-screen border-r bg-background", className)}>
      <div className="space-y-4 py-4">
        <div className="px-3 py-2">
          <h2 className="mb-2 px-4 text-lg font-semibold tracking-tight">
            PrompTree
          </h2>
          <div className="space-y-1">
            <Button
              asChild
              variant={pathname === "/" ? "secondary" : "ghost"}
              className="w-full justify-start"
            >
              <Link href="/">
                <LayoutDashboard className="mr-2 h-4 w-4" />
                概览
              </Link>
            </Button>
            {routes.map((route) => (
              <Button
                key={route.href}
                asChild
                variant={route.active ? "secondary" : "ghost"}
                className="w-full justify-start"
              >
                <Link href={route.href}>
                  <route.icon className="mr-2 h-4 w-4" />
                  {route.label}
                </Link>
              </Button>
            ))}
          </div>
        </div>
      </div>
      <div className="absolute bottom-4 left-4">
        <ThemeToggle />
      </div>
    </div>
  )
}

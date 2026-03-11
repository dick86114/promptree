"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Menu, Settings, Moon, Sun, Laptop, User, LogOut, LogIn } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu"
import { useTheme } from "next-themes"
import { toast } from "sonner"

interface HeaderProps {
  isLoggedIn?: boolean;
}

function UserMenuContent({
  isLoggedIn,
  onLogout,
  setTheme,
}: {
  isLoggedIn: boolean;
  onLogout: () => void;
  setTheme: (theme: string) => void;
}) {
  return (
    <>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Sun className="mr-2 h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute mr-2 h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="ml-2">主题切换</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem onClick={() => setTheme("light")}>
            <Sun className="mr-2 h-4 w-4" />
            <span>浅色模式</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("dark")}>
            <Moon className="mr-2 h-4 w-4" />
            <span>深色模式</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("system")}>
            <Laptop className="mr-2 h-4 w-4" />
            <span>跟随系统</span>
          </DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuSeparator />
      {isLoggedIn ? (
        <DropdownMenuItem onClick={onLogout} className="text-red-600 focus:text-red-600 cursor-pointer">
          <LogOut className="mr-2 h-4 w-4" />
          <span>退出登录</span>
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem asChild>
          <Link href="/login" className="w-full cursor-pointer flex items-center">
            <LogIn className="mr-2 h-4 w-4" />
            <span>登录</span>
          </Link>
        </DropdownMenuItem>
      )}
    </>
  );
}

export function Header({ isLoggedIn = false }: HeaderProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { setTheme } = useTheme()

  if (pathname === "/login") return null;

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.refresh();
      toast.success("已退出登录");
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error("退出登录失败");
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-4 md:px-10 py-3 shadow-sm transition-colors duration-300">
      <div className="flex h-10 items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-3 md:gap-4 font-bold text-lg md:text-xl text-foreground">
            <div className="size-8">
               {/* eslint-disable-next-line @next/next/no-img-element */}
               <img src="/logo_icon.png" alt="Promptree" className="w-full h-full object-contain" />
            </div>
            Promptree
          </Link>
        </div>

        <div className="flex flex-1 justify-end gap-8 items-center">
          <nav className="hidden md:flex items-center gap-9">
            <Link
              href="/"
              className={cn(
                "text-sm font-medium leading-normal transition-colors hover:text-primary",
                pathname === "/" ? "text-foreground" : "text-muted-foreground"
              )}
            >
              首页
            </Link>
            <Link
              href="/settings"
              className={cn(
                "text-sm font-medium leading-normal transition-colors hover:text-primary",
                pathname === "/settings" ? "text-foreground" : "text-muted-foreground"
              )}
            >
              设置
            </Link>
          </nav>
          
          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                  <User className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <UserMenuContent isLoggedIn={isLoggedIn} onLogout={handleLogout} setTheme={setTheme} />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Mobile Actions */}
          <div className="flex md:hidden items-center gap-2">
              <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-9 w-9">
                          <Menu className="h-5 w-5" />
                      </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem asChild>
                          <Link href="/" className={cn("flex items-center w-full", pathname === "/" && "font-bold")}>
                              首页
                          </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                          <Link href="/settings" className={cn("flex items-center w-full", pathname === "/settings" && "font-bold")}>
                              <Settings className="mr-2 h-4 w-4" />
                              设置
                          </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <UserMenuContent isLoggedIn={isLoggedIn} onLogout={handleLogout} setTheme={setTheme} />
                  </DropdownMenuContent>
              </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  )
}

"use client"
 
 import * as React from "react"
 import { Moon, Sun, Laptop } from "lucide-react"
 import { useTheme } from "next-themes"
 import { cn } from "@/lib/utils"
 
 export function ThemeToggle() {
   const { theme, setTheme } = useTheme()
   const [mounted, setMounted] = React.useState(false)
 
   React.useEffect(() => {
     setMounted(true)
   }, [])
 
   if (!mounted) {
     return <div className="w-[108px] h-9 rounded-full bg-slate-100/50 animate-pulse" />
   }
 
   return (
     <div className="flex items-center p-1 rounded-full bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">
       <button
         onClick={() => setTheme("light")}
         className={cn(
           "p-1.5 rounded-full transition-all duration-200",
           theme === "light" 
             ? "bg-white text-orange-500 shadow-sm dark:bg-slate-700" 
             : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
         )}
         title="浅色模式"
       >
         <Sun className="h-4 w-4" />
       </button>
       <button
         onClick={() => setTheme("system")}
         className={cn(
           "p-1.5 rounded-full transition-all duration-200",
           theme === "system" 
             ? "bg-white text-blue-500 shadow-sm dark:bg-slate-700" 
             : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
         )}
         title="跟随系统"
       >
         <Laptop className="h-4 w-4" />
       </button>
       <button
         onClick={() => setTheme("dark")}
         className={cn(
           "p-1.5 rounded-full transition-all duration-200",
           theme === "dark" 
             ? "bg-white text-indigo-500 shadow-sm dark:bg-slate-700" 
             : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
         )}
         title="深色模式"
       >
         <Moon className="h-4 w-4" />
       </button>
     </div>
   )
 }

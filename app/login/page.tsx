"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Lock, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "登录失败");
      }

      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "登录失败";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8f9fc] p-4">
      <div className="w-full max-w-md flex flex-col items-center">
        {/* Logo Section */}
        <div className="mb-8 flex flex-col items-center gap-4">
            <div className="w-48 h-auto">
                <Image
                    alt="Promptree Logo"
                    className="w-full h-full object-contain"
                    src="/logo.png"
                    width={192}
                    height={96}
                />
            </div>
        </div>

        <Card className="w-full shadow-[0px_4px_20px_0px_rgba(0,0,0,0.05)] border border-slate-200/60 bg-white rounded-2xl overflow-hidden">
          <CardHeader className="space-y-1 text-center pb-2 pt-8">
            <CardTitle className="text-xl font-bold text-slate-900">欢迎回来</CardTitle>
            <CardDescription className="text-slate-500 text-base">
              请输入访问密码以继续
            </CardDescription>
          </CardHeader>
          <CardContent className="p-8 pt-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        <Lock className="w-5 h-5" />
                    </div>
                    <Input
                        type="password"
                        placeholder="请输入密码"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isLoading}
                        className="h-12 pl-10 rounded-xl border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary/20 transition-all text-base"
                        autoFocus
                    />
                </div>
                {error && (
                  <p className="text-sm text-red-500 font-medium animate-in fade-in slide-in-from-top-1 text-center bg-red-50 py-2 rounded-lg border border-red-100">
                    {error}
                  </p>
                )}
              </div>
              <Button 
                type="submit" 
                className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-base shadow-lg shadow-blue-500/20 transition-all hover:shadow-blue-500/30 active:scale-[0.98]" 
                disabled={isLoading || !password}
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : (
                  <span className="flex items-center justify-center">
                    登录系统 <ArrowRight className="w-5 h-5 ml-2" />
                  </span>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
        
        <p className="mt-8 text-sm text-slate-400 font-medium">
            © 2024 Promptree. All rights reserved.
        </p>
      </div>
    </div>
  );
}

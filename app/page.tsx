"use client";

import { useState, useEffect, Suspense } from "react";
import useSWR from "swr";
import { Search, SlidersHorizontal, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Project } from "@prisma/client";
import { useSearchParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProjectCard, ProjectWithStats } from "@/components/project-card";
import { CreateProjectCard } from "@/components/create-project-card";
import { ProjectDialog, ProjectFormValues } from "@/components/project-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";

interface ProjectsResponse {
  data: ProjectWithStats[];
  metadata: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error("Failed to fetch");
  return res.json();
});

function ProjectsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoggedIn } = useAuth();
  
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("updatedAt-desc");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Debounce search query if needed, but for now passing directly to API
  const { data: response, error, isLoading, mutate } = useSWR<ProjectsResponse>(
    `/api/projects?page=${page}&limit=11&sort=${sort}&search=${searchQuery}`, 
    fetcher
  );
  
  const projects = response?.data || [];
  const metadata = response?.metadata;
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Handle "new" action from URL
  useEffect(() => {
    if (searchParams.get("action") === "new") {
      handleCreateClick();
      // Clean up URL
      router.replace("/");
    }
  }, [searchParams, router]);

  // Reset page when search changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  const handleCreateClick = () => {
    setSelectedProject(null);
    setIsDialogOpen(true);
  };

  const handleEditClick = (project: Project) => {
    setSelectedProject(project);
    setIsDialogOpen(true);
  };

  const handleDeleteClick = (project: Project) => {
    setProjectToDelete(project);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/projects/${projectToDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      mutate(); // Revalidate
      toast.success("项目已删除");
      setIsDeleteDialogOpen(false);
    } catch (error) {
      console.error(error);
      toast.error("删除失败，请重试");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (values: ProjectFormValues) => {
    setIsSubmitting(true);
    try {
      if (selectedProject) {
        // Edit
        const res = await fetch(`/api/projects/${selectedProject.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        if (!res.ok) throw new Error("Failed to update");
        toast.success("项目已更新");
      } else {
        // Create
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        if (!res.ok) throw new Error("Failed to create");
        toast.success("项目已创建");
      }
      mutate(); // Revalidate
      setIsDialogOpen(false);
    } catch (error) {
      console.error(error);
      toast.error("保存失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getSortLabel = (value: string) => {
    switch (value) {
      case 'updatedAt-desc': return '最近更新';
      case 'createdAt-desc': return '创建时间 (新到旧)';
      case 'createdAt-asc': return '创建时间 (旧到新)';
      case 'title-asc': return '名称 (A-Z)';
      case 'title-desc': return '名称 (Z-A)';
      default: return '排序';
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background pb-10 transition-colors duration-300">
      <div className="layout-container flex h-full grow flex-col px-10 py-5 w-full max-w-[1200px] mx-auto">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-4 border-b border-border mb-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-foreground text-[32px] font-bold leading-tight tracking-[-0.015em]">我的项目</h1>
            <p className="text-muted-foreground text-base font-normal leading-normal">管理和组织您的 AI 生成工作流。</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            {/* Search Input */}
             <div className="relative flex-1 min-w-[200px] sm:max-w-[240px]">
                 <div className="absolute left-0 top-0 h-full w-10 flex items-center justify-center text-muted-foreground">
                    <Search className="h-4 w-4" />
                 </div>
                <input
                  placeholder="搜索项目..."
                  className="h-10 w-full rounded-xl border border-border bg-card pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

             <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="flex items-center gap-2 bg-card border-border text-foreground h-10 px-4 rounded-xl hover:bg-accent min-w-[140px] justify-between transition-colors">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4" />
                    <span className="text-sm font-medium">{getSortLabel(sort)}</span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setSort('updatedAt-desc')}>最近更新</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSort('createdAt-desc')}>创建时间 (新到旧)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSort('createdAt-asc')}>创建时间 (旧到新)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSort('title-asc')}>名称 (A-Z)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSort('title-desc')}>名称 (Z-A)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Projects Grid */}
        {isLoading ? (
          <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
             <div className="col-span-full text-center py-20 text-muted-foreground">加载中...</div>
          </div>
        ) : error ? (
          <div className="col-span-full text-center py-20 text-red-500">加载失败，请稍后重试</div>
        ) : (
          <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {isLoggedIn && <CreateProjectCard onClick={handleCreateClick} />}
            
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onEdit={handleEditClick}
                onDelete={handleDeleteClick}
              />
            ))}
          </div>
        )}
        
        {/* Empty State */}
        {!isLoading && !error && projects.length === 0 && searchQuery && (
            <div className="text-center py-20 text-muted-foreground">
                未找到匹配的项目
            </div>
        )}

        {/* Pagination */}
        {!isLoading && !error && metadata && metadata.totalPages > 1 && (
            <div className="flex justify-center mt-12">
               <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="icon" 
                    disabled={!metadata.hasPrevPage} 
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className="size-10 rounded-lg border-border text-muted-foreground disabled:opacity-50 hover:bg-accent hover:text-foreground transition-colors"
                  >
                      <ChevronLeft className="h-5 w-5" />
                  </Button>
                  
                  {Array.from({ length: metadata.totalPages }, (_, i) => i + 1).map((p) => {
                      // Simple pagination logic: show all for now, or optimize if many pages
                      if (metadata.totalPages > 7 && Math.abs(p - page) > 2 && p !== 1 && p !== metadata.totalPages) {
                          if (Math.abs(p - page) === 3) return <span key={p} className="flex items-center justify-center size-10 text-muted-foreground font-medium">...</span>;
                          return null;
                      }
                      
                      return (
                          <Button 
                            key={p}
                            variant={p === page ? "default" : "ghost"} 
                            size="icon" 
                            onClick={() => setPage(p)}
                            className={`size-10 rounded-lg font-bold transition-all ${
                                p === page 
                                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" 
                                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                            }`}
                          >
                              {p}
                          </Button>
                      );
                  })}

                  <Button 
                    variant="outline" 
                    size="icon" 
                    disabled={!metadata.hasNextPage}
                    onClick={() => setPage(p => p + 1)}
                    className="size-10 rounded-lg border-border text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50 transition-colors"
                  >
                      <ChevronRight className="h-5 w-5" />
                  </Button>
               </div>
            </div>
        )}

        <ProjectDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          project={selectedProject}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
        />

        <ConfirmDialog
            open={isDeleteDialogOpen}
            onOpenChange={setIsDeleteDialogOpen}
            title="删除项目"
            description={
                <div className="space-y-2">
                    <p>确定要删除项目 <span className="font-bold text-foreground">{projectToDelete?.title}</span> 吗？</p>
                    <p className="text-red-500 font-medium text-xs">注意：此操作将永久删除该项目下的所有版本和图片文件，且无法恢复。</p>
                </div>
            }
            onConfirm={handleConfirmDelete}
            loading={isDeleting}
            confirmText="删除"
            variant="destructive"
        />
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}>
      <ProjectsContent />
    </Suspense>
  );
}

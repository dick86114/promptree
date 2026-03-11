import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { MoreHorizontal, Edit, Trash, History, Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import NextImage from "next/image";
import { Project } from "@prisma/client";

import { Button } from "@/components/ui/button";
import {
  Card,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/components/auth-provider";

export interface ProjectWithStats extends Project {
  stats?: {
    versions: number;
    images: number;
  };
  coverImage?: string | null;
}

interface ProjectCardProps {
  project: ProjectWithStats;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}

export function ProjectCard({ project, onEdit, onDelete }: ProjectCardProps) {
  const { isLoggedIn } = useAuth();
  return (
    <Card className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0px_4px_20px_0px_rgba(0,0,0,0.05)] dark:shadow-none transition-all hover:-translate-y-1 hover:shadow-[0px_8px_30px_0px_rgba(0,0,0,0.08)] dark:hover:shadow-[0px_8px_30px_0px_rgba(0,0,0,0.2)] cursor-pointer">
      {/* Cover Image Area */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        {project.coverImage ? (
          <NextImage 
            src={project.coverImage} 
            alt={project.title} 
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105" 
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            placeholder="blur"
            blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/+F9PQAI8wNPvd7POQAAAABJRU5ErkJggg=="
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-muted/50 to-muted">
            <ImageIcon className="h-10 w-10 text-muted-foreground/50" />
          </div>
        )}
        
      </div>

      {/* Link Overlay */}
      <Link 
        href={`/projects/${project.id}`} 
        className="absolute inset-0 z-0"
        prefetch={false}
      >
        <span className="sr-only">查看项目 {project.title}</span>
      </Link>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5 relative z-10 pointer-events-none">
        <div className="mb-2 flex items-start justify-between">
          <h3 className="truncate pr-8 text-lg font-bold leading-tight text-foreground pointer-events-auto">
            {project.title}
          </h3>
          
          {isLoggedIn && (
            <div className="absolute right-2 top-2 pointer-events-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:bg-accent hover:text-foreground"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MoreHorizontal className="h-4 w-4" />
                    <span className="sr-only">打开菜单</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(project);
                    }}
                  >
                    <Edit className="mr-2 h-4 w-4" />
                    编辑
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(project);
                    }}
                  >
                    <Trash className="mr-2 h-4 w-4" />
                    删除
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>

        {/* Spacer */}
        <div className="flex-1"></div>

        {/* Stats Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-xs font-medium text-muted-foreground">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5" title="版本数">
              <History className="h-3.5 w-3.5" />
              <span>{project.stats?.versions || 0}</span>
            </div>
            <div className="flex items-center gap-1.5" title="图片数">
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{project.stats?.images || 0}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-1">
            <span>
              {formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true, locale: zhCN })}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

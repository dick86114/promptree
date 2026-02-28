import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface CreateProjectCardProps {
  onClick: () => void;
  className?: string;
}

export function CreateProjectCard({ onClick, className }: CreateProjectCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative flex flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border-2 border-dashed border-border bg-card/50 transition-all hover:border-primary/50 hover:bg-accent cursor-pointer h-full min-h-[320px]",
        className
      )}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-card shadow-sm ring-1 ring-border transition-transform group-hover:scale-110">
        <Plus className="h-6 w-6 text-muted-foreground group-hover:text-primary" />
      </div>
      <h3 className="text-lg font-bold text-muted-foreground group-hover:text-primary transition-colors">
        创建新项目
      </h3>
    </div>
  );
}

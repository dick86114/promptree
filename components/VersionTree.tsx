
'use client';

import React from 'react';
import { useVersionStore, VersionNode } from '@/store/useVersionStore';
import { cn } from '@/lib/utils';
import { formatSmartTime } from '@/lib/date-utils';
import { Plus, Trash2, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/confirm-dialog';

interface VersionTreeProps {
  onAddChild: (parentId: string | null) => void;
  readOnly?: boolean;
}

// Helper to generate version label (e.g. v1, v1.1, v1.2, v1.1.1)
const getVersionLabel = (parentLabel: string = 'v', index: number, total: number): string => {
    // If root (parentId is null), use v1, v2 etc.
    // If child, append .1, .2 etc.
    // We use (total - index) because the list is sorted descending (newest first),
    // but we want labels to be chronological (oldest = 1, newest = N).
    const num = total - index;
    return parentLabel === 'v' ? `v${num}` : `${parentLabel}.${num}`;
};

const TreeNode = ({ 
  node, 
  onAddChild, 
  onDelete, 
  onSelect, 
  selectedId,
  label,
  readOnly
}: { 
  node: VersionNode; 
  onAddChild: (id: string) => void;
  onDelete: (id: string) => void;
  onSelect: (id: string) => void;
  selectedId: string | null;
  label: string;
  readOnly?: boolean;
}) => {
  const isSelected = node.id === selectedId;
  const hasChildren = node.children && node.children.length > 0;

  const handleDownloadZip = async (id: string, label: string, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
          // Trigger download
          // We can use a direct link or fetch blob. Direct link is easier but might need to handle filename.
          // Let's use fetch to handle filename properly if needed, or just open window.
          // But for zip download, direct navigation is fine if Content-Disposition is set.
          
          // However, to show toast and handle errors, fetch is better.
          toast.loading('正在打包下载...');
          
          const res = await fetch(`/api/versions/${id}/download?label=${encodeURIComponent(label)}`);
          if (!res.ok) throw new Error('Download failed');
          
          const blob = await res.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          // Filename is handled by backend header usually, but we can enforce it here if we know project name.
          // We don't have project name in props easily unless we pass it.
          // But backend knows it.
          // Let's trust backend header or fallback.
          
          // Actually, if we use fetch, we need to extract filename from header.
          const contentDisposition = res.headers.get('Content-Disposition');
          let filename = `version-${label}.zip`;
          if (contentDisposition) {
              const match = contentDisposition.match(/filename="?([^"]+)"?/);
              if (match && match[1]) filename = decodeURIComponent(match[1]);
          }
          
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
          toast.dismiss();
          toast.success('下载已开始');
      } catch (error) {
          console.error(error);
          toast.dismiss();
          toast.error('下载失败');
      }
  };

  return (
    <div className="relative">
      {/* Node Content */}
      <div className={cn("flex items-start gap-4 relative z-10 group", hasChildren ? "mb-2" : "mb-6")}>
        {/* Version Label */}
        <div className="flex-shrink-0 w-8 flex justify-center pt-2 relative z-10">
            <div className={cn(
                "px-1.5 h-5 rounded-full border text-[10px] font-mono font-bold flex items-center justify-center transition-colors",
                isSelected 
                  ? "bg-primary border-primary text-primary-foreground" 
                  : "bg-muted text-muted-foreground border-border"
            )}>
                {label}
            </div>
        </div>

        {/* Card */}
        <div className="flex-1 min-w-0">
          <div 
            className={cn(
              "bg-card border shadow-sm rounded-lg p-3 transition-all cursor-pointer relative group-hover:shadow-md",
              isSelected 
                ? "border-primary ring-1 ring-primary/5 shadow-md" 
                : "border-border hover:border-ring/30 opacity-80 hover:opacity-100"
            )}
            onClick={() => onSelect(node.id)}
          >
            {/* Active Marker */}
            {isSelected && (
              <div className="absolute -left-1 top-4 w-1 h-4 bg-primary rounded-r"></div>
            )}

            <div className="flex justify-between items-start mb-2">
              <div className="flex items-center gap-2 truncate pr-2 w-full">
                <span className={cn(
                  "font-medium text-sm truncate flex-1",
                  isSelected ? "text-foreground font-bold" : "text-muted-foreground"
                )}>
                  {node.promptPreview || "无提示词"}
                </span>
              </div>
              
              {/* Add Button (Hover) */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button 
                      className={cn(
                        "transition-colors p-0.5 rounded flex-shrink-0 ml-1",
                        isSelected 
                          ? "text-primary hover:text-primary/80 bg-primary/5" 
                          : "text-muted-foreground hover:text-primary hover:bg-muted"
                      )}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddChild(node.id);
                      }}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>创建子分支</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            {/* Info Row: Provider | Model | Ratio | Time */}
            <div className="flex flex-wrap items-center gap-2 text-[10px] mt-1">
                {node.imageCount !== undefined && node.imageCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                        {node.imageCount}张
                    </span>
                )}
                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800">
                    {node.modelProvider}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-600 border border-purple-100 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800">
                    {node.modelName}
                </span>
                {(node.config as { ratio?: string })?.ratio && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-50 text-orange-600 border border-orange-100 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800">
                        {(node.config as { ratio?: string }).ratio}
                    </span>
                )}
                <span className="text-muted-foreground ml-auto flex-shrink-0">
                    {formatSmartTime(node.createdAt)}
                </span>
                
                {/* Download Button (Group Hover) */}
                {node.imageCount && node.imageCount > 0 ? (
                    <button 
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-primary transition-opacity ml-1"
                      onClick={(e) => handleDownloadZip(node.id, label, e)}
                      title="下载全部图片"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                ) : null}

                {/* Delete Button (Group Hover) */}
                {!readOnly && (
                    <button 
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity ml-1 -mr-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(node.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>
          </div>
        </div>
      </div>

      {/* Children */}
      {hasChildren && (
        <div className="relative ml-4 pl-6 border-l-2 border-border pb-2">
          {node.children.map((child, idx) => (
            <div key={child.id} className="relative">
               {/* Horizontal Connector Line */}
               <div className="absolute -left-[26px] top-[24px] w-6 h-0.5 bg-border"></div>
               <TreeNode 
                  node={child}  
                  onAddChild={onAddChild} 
                  onDelete={onDelete} 
                  onSelect={onSelect} 
                  selectedId={selectedId} 
                  label={getVersionLabel(label, idx, node.children.length)}
                  readOnly={readOnly}
               />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const VersionTree = ({ onAddChild, readOnly }: VersionTreeProps) => {
  const { versions, selectedVersionId, selectVersion, deleteVersion } = useVersionStore();
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  
  const handleDelete = (id: string) => {
    setDeleteId(id);
  };

  const confirmDelete = () => {
    if (deleteId) {
      deleteVersion(deleteId);
      setDeleteId(null);
    }
  };

  return (
    <>
      <div className="h-full w-full relative min-h-[300px]">
        {versions.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
            <div 
              className="bg-primary/5 p-4 rounded-full mb-4 cursor-pointer hover:bg-primary/10 transition-all hover:scale-105 active:scale-95 group"
              onClick={() => onAddChild(null)}
            >
              <Plus className="w-8 h-8 text-primary group-hover:text-primary/80 transition-colors" />
            </div>
            <h3 className="text-lg font-semibold mb-2">开始你的创作</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-[200px]">
              点击上方加号，创建一个新版本开始生成图片。
            </p>
          </div>
        ) : (
          <div className="h-full overflow-y-auto p-4 pb-20">
            {versions.map((node, idx) => (
              <TreeNode 
                key={node.id} 
                node={node} 
                onAddChild={onAddChild} 
                onDelete={handleDelete} 
                onSelect={selectVersion} 
                selectedId={selectedVersionId} 
                label={getVersionLabel('v', idx, versions.length)}
                readOnly={readOnly}
              />
            ))}
          </div>
        )}
      </div>
      <ConfirmDialog 
        open={!!deleteId} 
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="删除版本"
        description="确定要删除此版本吗？删除后其所有子版本和图片也将被删除，且无法恢复。"
        onConfirm={confirmDelete}
        variant="destructive"
      />
    </>
  );
};

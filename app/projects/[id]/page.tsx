
'use client';

import React, { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { VersionTree } from '@/components/VersionTree';
import { VersionDetail } from '@/components/VersionDetail';
import { ImageList } from '@/components/ImageList';
import { useVersionStore } from '@/store/useVersionStore';
import { useImageStore } from '@/store/useImageStore';
import { Button } from '@/components/ui/button';
import { GitBranch, Share2, Save, Plus, Clock, Image as ImageIcon, Layers } from 'lucide-react';
import { CreateBranchModal } from '@/components/CreateBranchModal';
import { formatSmartTime } from '@/lib/date-utils';

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = params.id as string;
  const { fetchVersions, versions, selectVersion } = useVersionStore();
  const { clearImages } = useImageStore();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [modalParentId, setModalParentId] = React.useState<string | null>(null);
  const [projectTitle, setProjectTitle] = React.useState('Loading...');
  const [projectUpdatedAt, setProjectUpdatedAt] = React.useState<string | null>(null);

  useEffect(() => {
    if (projectId) {
      // Clear previous state
      clearImages();
      selectVersion(null); // Reset selected version
      
      fetchVersions(projectId);
      // Fetch project details
      fetch(`/api/projects/${projectId}`)
        .then(res => res.json())
        .then(data => {
            setProjectTitle(data.title);
            setProjectUpdatedAt(data.updatedAt);
        })
        .catch(() => setProjectTitle('Project'));
    }
  }, [projectId, fetchVersions]);

  const handleOpenModal = (parentId?: string) => {
    setModalParentId(parentId || null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setModalParentId(null);
  };

  // Calculate stats
  const { versionCount, imageCount, latestUpdatedAt } = React.useMemo(() => {
     let vCount = 0;
     let iCount = 0;
     let latest = projectUpdatedAt; // Default to project update time
     
     const traverse = (nodes: any[]) => {
         nodes.forEach(node => {
             vCount++;
             iCount += (node.imageCount || 0);
             if (node.createdAt && (!latest || new Date(node.createdAt) > new Date(latest))) {
                 latest = node.createdAt;
             }
             if (node.children) traverse(node.children);
         });
     };
     traverse(versions);
     return { versionCount: vCount, imageCount: iCount, latestUpdatedAt: latest };
  }, [versions, projectUpdatedAt]);

  if (!projectId) return null;

  return (
    <div className="h-[calc(100vh-4rem)] w-full bg-background flex flex-col overflow-hidden">
      {/* Mobile Layout (<768px) - Stacked */}
      <div className="md:hidden flex-1 overflow-y-auto bg-muted/30">
        <div className="p-4 bg-card border-b border-border mb-4">
             <h1 className="text-xl font-bold mb-2 text-foreground">{projectTitle}</h1>
             <Button size="sm" onClick={() => handleOpenModal()} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                新建主分支
             </Button>
        </div>
        <div className="px-4 pb-4">
            <div className="bg-card rounded-xl border border-border shadow-sm p-4 mb-4 overflow-auto max-h-[400px]">
                <VersionTree onAddChild={handleOpenModal} />
            </div>
            <div className="mb-4">
                <VersionDetail />
            </div>
            <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden h-[500px]">
                <ImageList />
            </div>
        </div>
      </div>

      {/* Desktop Layout (>=768px) - Resizable Panels matching HTML style */}
      <div className="hidden md:block h-full w-full">
        <ResizablePanelGroup orientation="horizontal">
          {/* Left Panel (60%) */}
          <ResizablePanel defaultSize={60} minSize={30} className="bg-muted/30 flex flex-col relative z-10">
                {/* Project Header */}
                <div className="p-6 border-b border-border bg-card flex-none">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h2 className="text-2xl font-bold text-foreground leading-tight mb-2">{projectTitle}</h2>
                            <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1.5 text-xs font-medium text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-100 dark:border-blue-800 px-2 py-0.5 rounded">
                                    <Layers className="w-3 h-3" />
                                    版本: {versionCount}
                                </span>
                                <span className="flex items-center gap-1.5 text-xs font-medium text-purple-600 bg-purple-50 dark:bg-purple-900/30 dark:text-purple-300 border border-purple-100 dark:border-purple-800 px-2 py-0.5 rounded">
                                    <ImageIcon className="w-3 h-3" />
                                    图片: {imageCount}
                                </span>
                                {latestUpdatedAt && (
                                    <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border">
                                        <Clock className="w-3 h-3" />
                                        上次编辑: {formatSmartTime(latestUpdatedAt)}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <Button size="sm" onClick={() => handleOpenModal()}>
                                <Plus className="w-4 h-4 mr-1" />
                                新建主分支
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Tree Area */}
                <div className="flex-1 overflow-y-auto p-8 bg-muted/30">
                    <VersionTree onAddChild={handleOpenModal} />
                </div>

                {/* Footer Detail */}
                <VersionDetail />
          </ResizablePanel>
          
          <ResizableHandle className="bg-border" />

          {/* Right Panel (40%) */}
          <ResizablePanel defaultSize={40} minSize={20} className="bg-card">
            <ImageList />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      {/* Modals */}
      {isModalOpen && (
        <CreateBranchModal 
            isOpen={isModalOpen} 
            onClose={handleCloseModal} 
            parentId={modalParentId} 
            projectId={projectId}
        />
      )}
    </div>
  );
}

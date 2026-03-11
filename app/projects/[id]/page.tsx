'use client';

import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { useVersionStore, type VersionNode } from '@/store/useVersionStore';
import { useImageStore } from '@/store/useImageStore';
import { Button } from '@/components/ui/button';
import { Plus, Clock, Image as ImageIcon, Layers, LayoutList, GitGraph } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/auth-provider';
const VersionTree = dynamic(() => import('@/components/VersionTree').then(m => m.VersionTree), { ssr: false });
const VersionDetail = dynamic(() => import('@/components/VersionDetail').then(m => m.VersionDetail), { ssr: false });
const ImageList = dynamic(() => import('@/components/ImageList').then(m => m.ImageList), { ssr: false });
const CreateBranchModal = dynamic(() => import('@/components/CreateBranchModal').then(m => m.CreateBranchModal), { ssr: false });
const ProjectOverview = dynamic(() => import('@/components/ProjectOverview').then(m => m.ProjectOverview), { ssr: false });
import { formatSmartTime } from '@/lib/date-utils';

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = params.id as string;
  const { isLoggedIn } = useAuth();
  const { fetchVersions, versions, selectVersion, isOverviewMode, toggleOverviewMode } = useVersionStore();
  const { clearImages } = useImageStore();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [modalParentId, setModalParentId] = React.useState<string | null>(null);
  const [projectTitle, setProjectTitle] = React.useState('Loading...');
  const [projectUpdatedAt, setProjectUpdatedAt] = React.useState<string | null>(null);

  useEffect(() => {
    if (projectId) {
      clearImages();
      useVersionStore.setState({ versions: [], selectedVersionId: null, isOverviewMode: false });
      
      fetchVersions(projectId).then((latestId) => {
        if (latestId) {
          selectVersion(latestId);
        }
      });

      // Fetch project details
      fetch(`/api/projects/${projectId}`)
        .then(res => res.json())
        .then(data => {
            setProjectTitle(data.title);
            setProjectUpdatedAt(data.updatedAt);
        })
        .catch(() => setProjectTitle('Project'));
    }

    return () => {
        clearImages();
        useVersionStore.setState({ versions: [], selectedVersionId: null, isOverviewMode: false });
    };
  }, [projectId, fetchVersions, clearImages, selectVersion]);

  const handleOpenModal = (parentId: string | null = null) => {
    setModalParentId(parentId);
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
     
     const traverse = (nodes: VersionNode[]) => {
         nodes.forEach(node => {
             vCount++;
             iCount += (node.imageCount || 0);
             const nodeDate = node.updatedAt || node.createdAt;
             if (nodeDate && (!latest || new Date(nodeDate) > new Date(latest))) {
                 latest = nodeDate;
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
      <div className="md:hidden flex-1 overflow-y-auto bg-muted/30 pb-safe">
        <div className="p-4 bg-card border-b border-border mb-4 sticky top-0 z-10 shadow-sm">
             <div className="flex justify-between items-center">
                 <h1 className="text-xl font-bold text-foreground">{projectTitle}</h1>
                 <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => handleOpenModal()} className="h-8" disabled={!isLoggedIn}>
                        <Plus className="w-4 h-4 mr-1" />
                        新建主分支
                    </Button>
                    <div className="flex bg-muted p-0.5 rounded-lg border border-border">
                        <button
                            className={cn("p-1.5 rounded-md transition-all", !isOverviewMode ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                            onClick={() => toggleOverviewMode(false)}
                        >
                            <LayoutList className="w-4 h-4" />
                        </button>
                        <button
                            className={cn("p-1.5 rounded-md transition-all", isOverviewMode ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                            onClick={() => toggleOverviewMode(true)}
                        >
                            <GitGraph className="w-4 h-4" />
                        </button>
                    </div>
                 </div>
             </div>
        </div>
        
        {isOverviewMode ? (
            <div className="px-4 pb-4">
                <ProjectOverview projectId={projectId} readOnly={!isLoggedIn} />
            </div>
        ) : (
            <div className="px-4 pb-4 flex flex-col gap-4">
                <div className="bg-card rounded-xl border border-border shadow-sm p-4 overflow-auto min-h-[200px] max-h-[400px]">
            <VersionTree onAddChild={handleOpenModal} readOnly={!isLoggedIn} />
        </div>
        <div>
            <VersionDetail readOnly={!isLoggedIn} />
        </div>
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden h-[500px]">
            <ImageList readOnly={!isLoggedIn} />
        </div>
            </div>
        )}
      </div>

      {/* Desktop Layout (>=768px) - Resizable Panels matching HTML style */}
      <div className="hidden md:block h-full w-full">
        {isOverviewMode ? (
            <div className="h-full flex flex-col">
                {/* Header for Overview Mode */}
                <div className="p-6 border-b border-border bg-card flex-none">
                    <div className="flex items-center justify-between">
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
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <div className="flex bg-muted p-0.5 rounded-lg border border-border mr-2">
                                <button
                                    className={cn("px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2", !isOverviewMode ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                                    onClick={() => toggleOverviewMode(false)}
                                >
                                    <LayoutList className="w-4 h-4" />
                                    详情视图
                                </button>
                                <button
                                    className={cn("px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2", isOverviewMode ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                                    onClick={() => toggleOverviewMode(true)}
                                >
                                    <GitGraph className="w-4 h-4" />
                                    全览视图
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto bg-muted/30">
                    <ProjectOverview projectId={projectId} readOnly={!isLoggedIn} />
                </div>
            </div>
        ) : (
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
                            <div className="flex gap-2 items-center">
                                <button
                                    onClick={() => handleOpenModal()}
                                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 shadow-sm mr-2"
                                    disabled={!isLoggedIn}
                                >
                                    <Plus className="w-4 h-4" />
                                    新建主分支
                                </button>
                                <div className="flex bg-muted p-0.5 rounded-lg border border-border">
                                    <button
                                        className={cn("px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2", !isOverviewMode ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                                        onClick={() => toggleOverviewMode(false)}
                                    >
                                        <LayoutList className="w-4 h-4" />
                                    详情视图
                                </button>
                                <button
                                    className={cn("px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2", isOverviewMode ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                                    onClick={() => toggleOverviewMode(true)}
                                >
                                    <GitGraph className="w-4 h-4" />
                                    全览视图
                                </button>
                            </div>
                            </div>
                        </div>
                    </div>

                    {/* Tree Area */}
                    <div className="flex-1 overflow-y-auto p-8 bg-muted/30">
                        <VersionTree onAddChild={handleOpenModal} readOnly={!isLoggedIn} />
                    </div>

                    {/* Footer Detail */}
                    <VersionDetail readOnly={!isLoggedIn} />
            </ResizablePanel>
            
            <ResizableHandle className="bg-border" />

            {/* Right Panel (40%) */}
            <ResizablePanel defaultSize={40} minSize={20} className="bg-card">
                <ImageList readOnly={!isLoggedIn} />
            </ResizablePanel>
            </ResizablePanelGroup>
        )}
      </div>

      {/* Modals */}
      {isModalOpen && (
        <CreateBranchModal 
            isOpen={isModalOpen} 
            onClose={handleCloseModal} 
            parentId={modalParentId} 
            projectId={projectId}
            readOnly={!isLoggedIn}
        />
      )}
    </div>
  );
}

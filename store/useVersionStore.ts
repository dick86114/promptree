
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

export interface VersionNode {
  id: string;
  parentId: string | null;
  prompt: string;
  promptPreview: string;
  modelProvider: string;
  modelName: string;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
  children: VersionNode[];
  isExpanded?: boolean;
  imageCount?: number;
  images?: ImageThumbnail[];
}

export interface ImageThumbnail {
  id: string;
  url: string;
  width: number;
  height: number;
  sizeKB?: number;
  createdAt: string;
}

interface VersionState {
  versions: VersionNode[];
  overviewVersions: VersionNode[];
  isOverviewMode: boolean;
  selectedVersionId: string | null;
  isLoading: boolean;
  error: string | null;
  providerMap: Record<string, string>;
  
  // Actions
  fetchVersions: (projectId: string) => Promise<string | null>; // Return latest version ID
  fetchOverviewData: (projectId: string) => Promise<void>;
  toggleOverviewMode: (isOverview?: boolean) => void;
  selectVersion: (versionId: string | null) => void;
  addVersion: (version: VersionNode) => void;
  deleteVersion: (versionId: string) => Promise<void>;
  toggleExpand: (versionId: string) => void;
  expandToNode: (versionId: string) => void;
  getVersionById: (versionId: string) => VersionNode | null;
  getVersionLabel: (versionId: string) => string;
  addGeneratedImages: (versionId: string, images: ImageThumbnail[]) => void;
}

interface ApiVersion {
  id: string;
  parentId: string | null;
  prompt: string;
  config: unknown;
  createdAt: string;
  updatedAt?: string;
  _count?: { images?: number };
  images?: ImageThumbnail[];
}

import { PROVIDERS } from '@/components/settings-sidebar';

const transformVersion = (apiVersion: ApiVersion, providerMap: Record<string, string> = {}): VersionNode => {
  let config: Record<string, unknown> = {};
  if (typeof apiVersion.config === 'string') {
    try {
      const parsed = JSON.parse(apiVersion.config);
      if (parsed && typeof parsed === 'object') {
        config = parsed as Record<string, unknown>;
      }
    } catch {
      config = {};
    }
  } else if (apiVersion.config && typeof apiVersion.config === 'object') {
    config = apiVersion.config as Record<string, unknown>;
  }
  
  let providerName = typeof config.provider === 'string' ? config.provider : 'Unknown';
  if (providerName === 'custom') {
      // First try to use the name stored directly in config
      if (typeof config.name === 'string' && config.name) {
          providerName = config.name;
      } 
      // If not, try to look up by configId in providerMap
      else if (typeof config.configId === 'string' && providerMap[config.configId]) {
          providerName = providerMap[config.configId];
      }
  } else {
      // Try to find if this provider ID exists in our custom configs map first (for custom providers)
      // This handles the case where provider field stores the custom provider ID (e.g. from configId)
      if (providerMap[providerName]) {
          providerName = providerMap[providerName];
      } else if (typeof config.configId === 'string' && providerMap[config.configId]) {
          // Fallback: check configId even if provider is not 'custom'
          providerName = providerMap[config.configId];
      } else {
          // Map standard providers to their display names
          const p = PROVIDERS.find(p => p.id === providerName);
          if (p) providerName = p.name;
      }
  }
    
  return {
    id: apiVersion.id,
    parentId: apiVersion.parentId,
    prompt: apiVersion.prompt,
    // Use full prompt for preview, CSS will truncate it
    promptPreview: apiVersion.prompt,
    modelProvider: providerName,
    modelName: typeof config.model === 'string' ? config.model : 'Default',
    config: config,
    createdAt: apiVersion.createdAt,
    updatedAt: apiVersion.updatedAt,
    children: [], // Initial empty children
    isExpanded: true,
    imageCount: apiVersion._count?.images || 0,
    images: apiVersion.images || [],
  };
};

const buildTree = (flatList: ApiVersion[], providerMap: Record<string, string> = {}) => {
  const map: Record<string, VersionNode> = {};
  const roots: VersionNode[] = [];

  // First pass: create nodes
  flatList.forEach(item => {
    map[item.id] = transformVersion(item, providerMap);
  });

  // Second pass: link children
  flatList.forEach(item => {
    const node = map[item.id];
    if (item.parentId && map[item.parentId]) {
      const parent = map[item.parentId];
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
};

export const useVersionStore = create<VersionState>()(
  devtools(
    (set, get) => ({
      versions: [],
      overviewVersions: [],
      isOverviewMode: false,
      selectedVersionId: null,
      isLoading: false,
      error: null,
      providerMap: {},

      fetchVersions: async (projectId: string) => {
        set({ isLoading: true, error: null });
        try {
          // Fetch versions and configs in parallel
          const [versionsRes, configsRes] = await Promise.all([
              fetch(`/api/projects/${projectId}/versions`, {
                cache: 'no-store',
                headers: { 'Pragma': 'no-cache', 'Cache-Control': 'no-cache' }
              }),
              fetch('/api/configs', {
                cache: 'no-store'
              })
          ]);

          if (!versionsRes.ok) throw new Error('Failed to fetch versions');
          const data = await versionsRes.json();
          
          const providerMap: Record<string, string> = {};
          if (configsRes.ok) {
              const configs = await configsRes.json();
              if (Array.isArray(configs)) {
                  configs.forEach((c: unknown) => {
                      if (!c || typeof c !== 'object') return;
                      const id = 'id' in c ? (c as { id?: unknown }).id : undefined;
                      const name = 'name' in c ? (c as { name?: unknown }).name : undefined;
                      if (typeof id === 'string' && typeof name === 'string' && id && name) providerMap[id] = name;
                  });
              }
          }
          set({ providerMap });
          
          // Build tree from flat list
          const tree = Array.isArray(data) ? buildTree(data, providerMap) : [];
          set({ versions: tree, isLoading: false });
          
          // Return the ID of the first item (which is the latest due to backend sorting)
          return Array.isArray(data) && data.length > 0 ? data[0].id : null;
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to fetch versions';
          set({ error: message, isLoading: false });
          return null;
        }
      },

      fetchOverviewData: async (projectId: string) => {
        set({ isLoading: true, error: null });
        try {
          // Use existing providerMap if available, or fetch again?
          // Usually fetchVersions is called first, so providerMap is populated.
          // But overview might be refreshed independently.
          // For simplicity, reuse get().providerMap
          
          const res = await fetch(`/api/projects/${projectId}/overview`, {
            cache: 'no-store',
            headers: {
              'Pragma': 'no-cache',
              'Cache-Control': 'no-cache'
            }
          });
          if (!res.ok) throw new Error('Failed to fetch overview data');
          const data = await res.json();
          
          // Build tree from flat list (reuse logic)
          const tree = Array.isArray(data) ? buildTree(data, get().providerMap) : [];
          set({ overviewVersions: tree, isLoading: false });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to fetch overview data';
          set({ error: message, isLoading: false });
        }
      },

      toggleOverviewMode: (isOverview?: boolean) => {
        set((state) => ({ 
            isOverviewMode: isOverview !== undefined ? isOverview : !state.isOverviewMode 
        }));
      },

      selectVersion: (versionId: string | null) => {
        set({ selectedVersionId: versionId });
      },

      addVersion: (newVersion: VersionNode) => {
        set((state) => {
          // Recursive helper to add node
          const addNode = (nodes: VersionNode[]): VersionNode[] => {
            return nodes.map((node) => {
              if (node.id === newVersion.parentId) {
                return {
                  ...node,
                  children: [newVersion, ...node.children],
                  isExpanded: true,
                };
              }
              if (node.children.length > 0) {
                return {
                  ...node,
                  children: addNode(node.children),
                };
              }
              return node;
            });
          };

          if (!newVersion.parentId) {
            // Root node
            return { versions: [newVersion, ...state.versions] };
          }
          
          return { versions: addNode(state.versions) };
        });
      },

      deleteVersion: async (versionId: string) => {
        const state = get();
        // Helper to find parent ID in current tree
        const findParentId = (nodes: VersionNode[], targetId: string): string | null => {
            for (const node of nodes) {
                if (node.children.some(child => child.id === targetId)) {
                    return node.id;
                }
                const found = findParentId(node.children, targetId);
                if (found) return found;
            }
            return null;
        };

        const parentId = findParentId(state.versions, versionId);

        // Optimistic update
        set((prevState) => {
            const deleteNode = (nodes: VersionNode[]): VersionNode[] => {
                return nodes.filter(n => n.id !== versionId).map(n => ({
                    ...n,
                    children: deleteNode(n.children)
                }));
            };
            const newVersions = deleteNode(prevState.versions);
            
            // Determine next selection
            let nextSelectedId: string | null = null;
            if (parentId) {
                nextSelectedId = parentId;
            } else if (newVersions.length > 0) {
                nextSelectedId = newVersions[0].id;
            }

            return { 
                versions: newVersions,
                selectedVersionId: nextSelectedId
            };
        });

        try {
             const res = await fetch(`/api/versions/${versionId}`, { method: 'DELETE' });
             if (!res.ok) throw new Error('Delete failed');
        } catch (error: unknown) {
            console.error(error);
            // Ideally revert here, but for now we log error
        }
      },

      toggleExpand: (versionId: string) => {
        set((state) => {
             const toggleNode = (nodes: VersionNode[]): VersionNode[] => {
                return nodes.map(n => {
                    if (n.id === versionId) {
                        return { ...n, isExpanded: !n.isExpanded };
                    }
                    return { ...n, children: toggleNode(n.children) };
                });
            };
            return { versions: toggleNode(state.versions) };
        });
      },
      
      getVersionById: (versionId: string) => {
          const findNode = (nodes: VersionNode[]): VersionNode | null => {
              for (const node of nodes) {
                  if (node.id === versionId) return node;
                  if (node.children) {
                      const found = findNode(node.children);
                      if (found) return found;
                  }
              }
              return null;
          };
          return findNode(get().versions);
      },
      
      getVersionLabel: (versionId: string) => {
           // This requires traversing and calculating indices.
           // Simplified version: just return ID or implement full traversal if needed.
           // For now let's implement a recursive finder that builds the label.
           
           const findLabel = (nodes: VersionNode[], targetId: string, prefix: string = 'v'): string | null => {
               for (let i = 0; i < nodes.length; i++) {
                   const node = nodes[i];
                   // Note: nodes are usually sorted newest first (desc) from backend.
                   // So index 0 is the latest.
                   // If we want v1, v2 chronological, we need to know total count or reverse index.
                   // Let's assume nodes are passed in display order (which seems to be newest first in UI tree).
                   // In VersionTree.tsx we use `versions.length - idx`.
                   
                   // Let's stick to the logic used in VersionTree.tsx but we need to know the index in the *current level*.
                   // Actually, `versions` in store might be sorted by createdAt desc.
                   
                   const currentLabel = prefix === 'v' ? `v${nodes.length - i}` : `${prefix}.${nodes.length - i}`;
                   
                   if (node.id === targetId) return currentLabel;
                   
                   if (node.children && node.children.length > 0) {
                       const childLabel = findLabel(node.children, targetId, currentLabel);
                       if (childLabel) return childLabel;
                   }
               }
               return null;
           };
           
           return findLabel(get().versions, versionId) || 'unknown';
      },

      addGeneratedImages: (versionId: string, images: ImageThumbnail[]) => {
        set((state) => {
            const updateNode = (nodes: VersionNode[]): VersionNode[] => {
                return nodes.map(n => {
                    if (n.id === versionId) {
                        return { 
                            ...n, 
                            imageCount: (n.imageCount || 0) + images.length,
                            images: [...images, ...(n.images || [])]
                        };
                    }
                    if (n.children.length > 0) {
                        return { ...n, children: updateNode(n.children) };
                    }
                    return n;
                });
            };
            
            // Update both trees
            return { 
                versions: updateNode(state.versions),
                overviewVersions: updateNode(state.overviewVersions)
            };
        });
      }
    }),
    { name: 'VersionStore' }
  )
);

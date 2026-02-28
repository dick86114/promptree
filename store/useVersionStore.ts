
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import dayjs from 'dayjs';

export interface VersionNode {
  id: string;
  parentId: string | null;
  prompt: string;
  promptPreview: string;
  modelProvider: string;
  modelName: string;
  config: any;
  createdAt: string;
  children: VersionNode[];
  isExpanded?: boolean;
  imageCount?: number;
}

interface VersionState {
  versions: VersionNode[];
  selectedVersionId: string | null;
  isLoading: boolean;
  error: string | null;
  
  // Actions
  fetchVersions: (projectId: string) => Promise<void>;
  selectVersion: (versionId: string | null) => void;
  addVersion: (version: VersionNode) => void;
  deleteVersion: (versionId: string) => Promise<void>;
  toggleExpand: (versionId: string) => void;
  expandToNode: (versionId: string) => void;
  getVersionById: (versionId: string) => VersionNode | null;
  getVersionLabel: (versionId: string) => string;
}

const transformVersion = (apiVersion: any): VersionNode => {
  const config = typeof apiVersion.config === 'string' 
    ? JSON.parse(apiVersion.config) 
    : apiVersion.config || {};
    
  return {
    id: apiVersion.id,
    parentId: apiVersion.parentId,
    prompt: apiVersion.prompt,
    // Use full prompt for preview, CSS will truncate it
    promptPreview: apiVersion.prompt,
    modelProvider: config.provider || 'Unknown',
    modelName: config.model || 'Default',
    config: config,
    createdAt: apiVersion.createdAt,
    children: [], // Initial empty children
    isExpanded: true,
    imageCount: apiVersion._count?.images || 0,
  };
};

const buildTree = (flatList: any[]) => {
  const map: Record<string, VersionNode> = {};
  const roots: VersionNode[] = [];

  // First pass: create nodes
  flatList.forEach(item => {
    map[item.id] = transformVersion(item);
  });

  // Second pass: link children
  // Need to handle sorting. Backend returns desc by createdAt.
  // We want to keep that order or specific tree order.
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
      selectedVersionId: null,
      isLoading: false,
      error: null,

      fetchVersions: async (projectId: string) => {
        set({ isLoading: true, error: null });
        try {
          const res = await fetch(`/api/projects/${projectId}/versions`);
          if (!res.ok) throw new Error('Failed to fetch versions');
          const data = await res.json();
          
          // Build tree from flat list
          const tree = Array.isArray(data) ? buildTree(data) : [];
          set({ versions: tree, isLoading: false });
        } catch (error: any) {
          set({ error: error.message, isLoading: false });
        }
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
        // Optimistic update
        set((state) => {
            const deleteNode = (nodes: VersionNode[]): VersionNode[] => {
                return nodes.filter(n => n.id !== versionId).map(n => ({
                    ...n,
                    children: deleteNode(n.children)
                }));
            };
            return { versions: deleteNode(state.versions) };
        });

        try {
             const res = await fetch(`/api/versions/${versionId}`, { method: 'DELETE' });
             if (!res.ok) throw new Error('Delete failed');
        } catch (error: any) {
            // Revert or show error
            console.error(error);
            // Ideally we should reload versions here to revert optimistic update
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
      }
    }),
    { name: 'VersionStore' }
  )
);

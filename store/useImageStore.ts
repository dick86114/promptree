
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

export interface Image {
  id: string;
  url: string;
  width: number;
  height: number;
  ratio?: string;
  sizeKB?: number;
  duration?: number; // ms
  createdAt: string;
  // Metadata for UI
  version?: {
    modelProvider?: string;
    modelName?: string;
    config?: unknown;
  }
}

interface ImageState {
  images: Image[];
  layout: 'grid' | 'list';
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchImages: (versionId: string) => Promise<void>;
  addImage: (image: Image) => void;
  deleteImage: (imageId: string) => Promise<void>;
  toggleLayout: (layout: 'grid' | 'list') => void;
  clearImages: () => void;
}

export const useImageStore = create<ImageState>()(
  devtools(
    (set) => ({
      images: [],
      layout: 'grid',
      isLoading: false,
      error: null,

      clearImages: () => set({ images: [] }),

      fetchImages: async (versionId: string) => {
        set({ isLoading: true, error: null });
        try {
          const res = await fetch(`/api/versions/${versionId}/images`);
          if (!res.ok) throw new Error('Failed to fetch images');
          const data = await res.json();
          set({ images: data, isLoading: false });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to fetch images';
          set({ error: message, isLoading: false });
        }
      },

      addImage: (newImage: Image) => {
        set((state) => ({ images: [newImage, ...state.images] }));
      },

      deleteImage: async (imageId: string) => {
        // Optimistic update
        set((state) => ({ images: state.images.filter((img) => img.id !== imageId) }));
        
        try {
            const res = await fetch(`/api/images/${imageId}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Delete failed');
        } catch (error: unknown) {
            console.error(error);
        }
      },

      toggleLayout: (layout: 'grid' | 'list') => {
        set({ layout });
      },
    }),
    { name: 'ImageStore' }
  )
);

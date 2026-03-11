import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatFileSize(sizeKB: number | undefined): string {
  if (sizeKB === undefined || sizeKB === null) return '';
  if (sizeKB === 0) return '0 KB';
  
  // Since we store in KB, let's display nicely
  if (sizeKB < 1024) {
      return `${sizeKB.toFixed(1)} KB`;
  }
  const sizeMB = sizeKB / 1024;
  return `${sizeMB.toFixed(2)} MB`;
}

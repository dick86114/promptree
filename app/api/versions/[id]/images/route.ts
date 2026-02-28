
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import fs from 'fs/promises';
import path from 'path';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: versionId } = await params;
    
    // Fetch images belonging to this version
    const images = await prisma.image.findMany({
      where: {
        versionId: versionId
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Enhance images with file size if sizeKB is missing
    const enhancedImages = await Promise.all(images.map(async (img) => {
        if (img.sizeKB) return img;
        
        // Try to read file size from disk if url is local
        if (img.url.startsWith('/uploads/')) {
            try {
                const filePath = path.join(process.cwd(), 'public', img.url);
                const stats = await fs.stat(filePath);
                const sizeKB = parseFloat((stats.size / 1024).toFixed(2));
                
                // Update DB for future performance
                await prisma.image.update({ where: { id: img.id }, data: { sizeKB } });
                
                return { ...img, sizeKB };
            } catch (e) {
                // File not found or error
                return img;
            }
        }
        return img;
    }));

    return NextResponse.json(enhancedImages);
  } catch (error) {
    console.error("Failed to fetch version images:", error);
    return NextResponse.json(
      { error: "Failed to fetch images" },
      { status: 500 }
    );
  }
}

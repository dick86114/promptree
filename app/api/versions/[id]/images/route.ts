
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
    
    // Fetch images belonging to this version with version metadata
    const images = await prisma.image.findMany({
      where: {
        versionId: versionId
      },
      orderBy: {
        createdAt: 'desc'
      },
      include: {
        version: {
          select: {
            config: true
          }
        }
      }
    });

    // Enhance images with file size if sizeKB is missing and flatten metadata
    const enhancedImages = await Promise.all(images.map(async (img) => {
        const enhancedImg: Record<string, unknown> = { ...img };
        
        // Parse config to extract provider/model
        if (img.version?.config) {
            const config = img.version.config as unknown;
            const configObj = (config && typeof config === 'object') ? (config as Record<string, unknown>) : {};
            enhancedImg.version = {
                modelProvider: typeof configObj.provider === 'string' ? configObj.provider : 'unknown',
                modelName: typeof configObj.model === 'string' ? configObj.model : 'unknown',
                config: config
            };
        }

        if (img.sizeKB) return enhancedImg;
        
        // Try to read file size from disk if url is local
        if (img.url.startsWith('/uploads/')) {
            try {
                const filePath = path.join(process.cwd(), 'public', img.url);
                const stats = await fs.stat(filePath);
                const sizeKB = parseFloat((stats.size / 1024).toFixed(2));
                
                // Update DB for future performance
                await prisma.image.update({ where: { id: img.id }, data: { sizeKB } });
                
                enhancedImg.sizeKB = sizeKB;
                return enhancedImg;
            } catch {
                return enhancedImg;
            }
        }
        return enhancedImg;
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

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import JSZip from "jszip";
import path from "path";
import fs from "fs/promises";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: versionId } = await params;
    const { searchParams } = new URL(req.url);
    const label = searchParams.get('label') || 'version';

    const version = await prisma.version.findUnique({
      where: { id: versionId },
      include: {
        project: { select: { title: true } },
        images: true,
      },
    });

    if (!version || !version.images.length) {
      return NextResponse.json({ error: "No images found" }, { status: 404 });
    }

    const zip = new JSZip();
    
    // Add images to zip
    for (const img of version.images) {
      try {
        let buffer: Buffer;
        const filename = path.basename(img.url);

        if (img.url.startsWith('/uploads/')) {
          // Local file
          const filePath = path.join(process.cwd(), 'public', img.url);
          buffer = await fs.readFile(filePath);
        } else {
          // Remote file
          const res = await fetch(img.url);
          if (!res.ok) continue;
          buffer = Buffer.from(await res.arrayBuffer());
        }
        
        zip.file(filename, buffer);
      } catch (error) {
        console.error(`Failed to add image ${img.id} to zip:`, error);
      }
    }

    const content = await zip.generateAsync({ type: "nodebuffer" });
    const safeTitle = version.project.title.replace(/[\\/:*?"<>|]/g, "_");
    
    // Extract model name from config
    const config = version.config;
    let modelName = 'unknown-model';
    if (config && typeof config === 'object' && 'model' in config) {
      const value = (config as { model?: unknown }).model;
      if (typeof value === 'string') modelName = value;
    }
    const safeModelName = modelName.replace(/[\\/:*?"<>|]/g, "_");
    
    // Format date as YYYYMMDDHHmm
    const date = new Date(version.createdAt);
    // Use simple ISO string slice for UTC, or adjust to local time if needed. 
    // ISO string is UTC. User likely expects local time or consistent time.
    // Let's use UTC to be safe and consistent, or simple formatting.
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const dateStr = `${year}${month}${day}${hours}${minutes}`;

    // Filename format: Project_NodeName_Model_Date.zip
    const downloadFilename = `${safeTitle}_${label}_${safeModelName}_${dateStr}.zip`;

    return new NextResponse(content as unknown as BodyInit, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(downloadFilename)}"`,
      },
    });
  } catch (error: unknown) {
    console.error("Download failed:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}

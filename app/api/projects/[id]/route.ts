import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import fs from 'fs/promises';
import path from 'path';
import { verifySession } from '@/lib/session';
import { cookies } from 'next/headers';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = await prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(project);
  } catch (error) {
    console.error('Failed to fetch project:', error);
    return NextResponse.json(
      { error: 'Failed to fetch project' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const session = cookieStore.get('session')?.value;
  if (!session || !(await verifySession(session))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { title, description } = body;

    const project = await prisma.project.update({
      where: { id },
      data: {
        title,
        description,
      },
    });

    return NextResponse.json(project);
  } catch (error: unknown) {
    console.error('Failed to update project:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to update project' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const session = cookieStore.get('session')?.value;
  if (!session || !(await verifySession(session))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;

    // 1. Find all versions
    const versions = await prisma.version.findMany({
      where: { projectId: id },
      select: { id: true }
    });
    
    const versionIds = versions.map(v => v.id);

    // 2. Find all images
    const images = await prisma.image.findMany({
      where: { versionId: { in: versionIds } },
      select: { id: true, url: true }
    });

    // 3. Delete files from disk
    const uploadDir = path.join(process.cwd(), 'public');
    for (const img of images) {
      if (img.url.startsWith('/uploads/')) {
        const filePath = path.join(uploadDir, img.url);
        try {
          await fs.unlink(filePath);
        } catch (e) {
          console.error(`Failed to delete file: ${filePath}`, e);
          // Continue deleting other files
        }
      }
    }

    // 4. Delete images from DB
    await prisma.image.deleteMany({
      where: { versionId: { in: versionIds } }
    });

    // 5. Delete versions from DB
    // First break self-relations to avoid constraint errors
    await prisma.version.updateMany({
        where: { projectId: id },
        data: { parentId: null }
    });

    await prisma.version.deleteMany({
      where: { projectId: id }
    });

    // 6. Delete project
    await prisma.project.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('Failed to delete project:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return NextResponse.json(
          { error: 'Project not found' },
          { status: 404 }
        );
      }
    return NextResponse.json(
      { error: 'Failed to delete project' },
      { status: 500 }
    );
  }
}

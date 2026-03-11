import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { deleteFromS3 } from '@/lib/s3';
import { verifySession } from '@/lib/session';
import { cookies } from 'next/headers';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const version = await prisma.version.findUnique({
      where: { id },
      include: {
        images: true,
      },
    });

    if (!version) {
      return NextResponse.json(
        { error: 'Version not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(version);
  } catch (error) {
    console.error('Failed to fetch version:', error);
    return NextResponse.json(
      { error: 'Failed to fetch version' },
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
    const { prompt, config, note } = body;

    const version = await prisma.version.update({
      where: { id },
      data: {
        prompt,
        config,
        note,
      },
    });

    return NextResponse.json(version);
  } catch (error: unknown) {
    console.error('Failed to update version:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return NextResponse.json(
          { error: 'Version not found' },
          { status: 404 }
        );
      }
    return NextResponse.json(
      { error: 'Failed to update version' },
      { status: 500 }
    );
  }
}

// Recursive deletion helper
async function deleteVersionRecursively(id: string) {
  // 1. Find all children first (depth-first deletion)
  const children = await prisma.version.findMany({
    where: { parentId: id },
    select: { id: true }
  });

  // 2. Recursively delete children
  for (const child of children) {
    await deleteVersionRecursively(child.id);
  }

  // 3. Find and delete associated images (DB + S3)
  const images = await prisma.image.findMany({
    where: { versionId: id },
  });

  if (images.length > 0) {
    // Delete from S3
    await Promise.all(images.map(async (img) => {
      try {
        // Extract key from URL (e.g. /api/images/uuid.png -> uuid.png)
        // Or full URL if it's external. Our generate API uses /api/images/filename
        const key = img.url.split('/').pop();
        if (key) {
            await deleteFromS3(key);
        }
      } catch (e) {
        console.error(`Failed to delete S3 object for image ${img.id}:`, e);
      }
    }));

    // Delete from DB
    await prisma.image.deleteMany({
      where: { versionId: id },
    });
  }

  // 4. Finally delete the version itself
  await prisma.version.delete({
    where: { id },
  });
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

    // Check if version exists first
    const version = await prisma.version.findUnique({
      where: { id },
    });

    if (!version) {
        return NextResponse.json(
          { error: 'Version not found' },
          { status: 404 }
        );
    }
    
    // Perform recursive deletion
    await deleteVersionRecursively(id);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('Failed to delete version:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return NextResponse.json(
          { error: 'Version not found' },
          { status: 404 }
        );
      }
    return NextResponse.json(
      { error: 'Failed to delete version' },
      { status: 500 }
    );
  }
}

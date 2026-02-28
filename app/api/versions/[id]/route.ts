import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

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
  } catch (error) {
    console.error('Failed to update version:', error);
    // @ts-ignore
    if (error.code === 'P2025') {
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

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Check for children
    const childCount = await prisma.version.count({
      where: { parentId: id },
    });

    if (childCount > 0) {
      return NextResponse.json(
        { error: 'Cannot delete version with children versions' },
        { status: 400 }
      );
    }
    
    // First delete related images
    await prisma.image.deleteMany({
      where: { versionId: id },
    });

    await prisma.version.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete version:', error);
    // @ts-ignore
    if (error.code === 'P2025') {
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

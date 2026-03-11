import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;

    const versions = await prisma.version.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      include: {
        images: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            url: true,
            width: true,
            height: true,
            sizeKB: true,
            createdAt: true
          }
        },
        _count: {
          select: { images: true }
        }
      }
    });

    return NextResponse.json(versions);
  } catch (error) {
    console.error('Failed to fetch project overview:', error);
    return NextResponse.json(
      { error: 'Failed to fetch project overview' },
      { status: 500 }
    );
  }
}

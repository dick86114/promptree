import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifySession } from '@/lib/session';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    
    // Check if project exists first might be good practice, but not strictly required if we just return empty list
    const versions = await prisma.version.findMany({
      where: { projectId },
      orderBy: { updatedAt: 'desc' }, // Sort by recently active
      include: {
        _count: {
          select: { images: true },
        },
      },
    });

    return NextResponse.json(versions);
  } catch (error) {
    console.error('Failed to fetch versions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch versions' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const session = cookieStore.get('session')?.value;
  if (!session || !(await verifySession(session))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id: projectId } = await params;
    const body = await request.json();
    const { prompt, config, parentId, note } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    const version = await prisma.version.create({
      data: {
        projectId,
        prompt,
        config: config || {},
        parentId: parentId || null,
        note,
      },
      include: {
        _count: { select: { images: true } }
      }
    });

    return NextResponse.json(version, { status: 201 });
  } catch (error) {
    console.error('Failed to create version:', error);
    return NextResponse.json(
      { error: 'Failed to create version' },
      { status: 500 }
    );
  }
}

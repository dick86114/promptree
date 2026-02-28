import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '12');
    const sort = searchParams.get('sort') || 'updatedAt-desc';
    const search = searchParams.get('search') || '';

    const skip = (page - 1) * limit;

    let orderBy: any = { updatedAt: 'desc' };
    if (sort === 'createdAt-desc') orderBy = { createdAt: 'desc' };
    if (sort === 'createdAt-asc') orderBy = { createdAt: 'asc' };
    if (sort === 'title-asc') orderBy = { title: 'asc' };
    if (sort === 'title-desc') orderBy = { title: 'desc' };
    if (sort === 'updatedAt-asc') orderBy = { updatedAt: 'asc' };

    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: {
          id: true,
          title: true,
          description: true,
          createdAt: true,
          updatedAt: true,
          versions: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              images: {
                take: 1,
                select: { url: true },
                orderBy: { createdAt: 'desc' }
              },
              _count: {
                select: { images: true }
              }
            }
          }
        }
      }),
      prisma.project.count({ where })
    ]);

    const projectsWithStats = projects.map(project => {
      const versionCount = project.versions.length;
      const imageCount = project.versions.reduce((acc, v) => acc + v._count.images, 0);
      const latestVersionWithImage = project.versions.find(v => v.images.length > 0);
      const coverImage = latestVersionWithImage?.images[0]?.url || null;

      // Remove versions from response to keep it light, unless needed
      const { versions, ...rest } = project;
      
      return {
        ...rest,
        stats: {
          versions: versionCount,
          images: imageCount,
        },
        coverImage
      };
    });

    return NextResponse.json({
      data: projectsWithStats,
      metadata: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    console.error('Failed to fetch projects:', error);
    return NextResponse.json(
      { error: 'Failed to fetch projects' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, description } = body;

    if (!title) {
      return NextResponse.json(
        { error: 'Title is required' },
        { status: 400 }
      );
    }

    const project = await prisma.project.create({
      data: {
        title,
        description: description || '',
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error('Failed to create project:', error);
    return NextResponse.json(
      { error: 'Failed to create project' },
      { status: 500 }
    );
  }
}

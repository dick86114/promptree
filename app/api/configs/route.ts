import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifySession } from '@/lib/session';
import { cookies } from 'next/headers';

export async function GET() {
  try {
    const configs = await prisma.aIConfig.findMany({
      orderBy: [
        { isDefault: 'desc' },
        { provider: 'asc' },
        { id: 'asc' },
      ],
    });
    return NextResponse.json(configs);
  } catch (error) {
    console.error('Failed to fetch configs:', error);
    return NextResponse.json(
      { error: 'Failed to fetch configs' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const session = cookieStore.get('session')?.value;
  if (!session || !(await verifySession(session))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { name, provider, baseUrl, apiKey, models, isDefault } = body;

    if (!provider || !baseUrl || !apiKey) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate URL
    try {
        new URL(baseUrl);
    } catch {
        return NextResponse.json(
            { error: 'Invalid Base URL' },
            { status: 400 }
        );
    }

    // If isDefault is true, we need to unset other defaults
    if (isDefault) {
        await prisma.aIConfig.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
    }

    const config = await prisma.aIConfig.create({
        data: {
          name, // Optional name for custom providers
          provider,
          baseUrl,
          apiKey,
          models: models || [],
          isDefault: isDefault || false,
        },
    });

    return NextResponse.json(config, { status: 201 });
  } catch (error) {
    console.error('Failed to create config:', error);
    return NextResponse.json(
      { error: 'Failed to create config' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const cookieStore = await cookies();
  const session = cookieStore.get('session')?.value;
  if (!session || !(await verifySession(session))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, name, provider, baseUrl, apiKey, models, isDefault } = body;

    if (!id || !provider || !baseUrl || !apiKey) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate URL
    try {
        new URL(baseUrl);
    } catch {
        return NextResponse.json(
            { error: 'Invalid Base URL' },
            { status: 400 }
        );
    }

    if (isDefault) {
        await prisma.aIConfig.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
    }

    const config = await prisma.aIConfig.update({
        where: { id },
        data: {
          name, // Allow updating name
          provider,
          baseUrl,
          apiKey,
          models: models || [],
          isDefault: isDefault || false,
        },
    });

    return NextResponse.json(config);
  } catch (error) {
    console.error('Failed to update config:', error);
    return NextResponse.json(
      { error: 'Failed to update config' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

function normalizeProvider(provider: string) {
  const p = (provider || '').trim();
  const lower = p.toLowerCase();
  if (p.includes('自定义') || lower === 'custom' || lower.includes('custom')) return 'custom';
  if (lower === 'openai' || lower.includes('openai')) return 'openai';
  if (lower === 'anthropic' || lower.includes('anthropic') || lower.includes('claude')) return 'anthropic';
  if (lower === 'gemini' || lower.includes('gemini')) return 'gemini';
  return lower || 'custom';
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { provider: rawProvider, baseUrl, apiKey, models, isDefault } = body;
    const provider = normalizeProvider(rawProvider);

    const result = await prisma.$transaction(async (tx) => {
      // If setting to default, unset others
      if (isDefault === true) {
        await tx.aIConfig.updateMany({
          where: { 
            isDefault: true,
            id: { not: id } // Don't update self if it was already default (optimization)
          },
          data: { isDefault: false },
        });
      }

      const config = await tx.aIConfig.update({
        where: { id },
        data: {
          provider,
          baseUrl,
          apiKey,
          models,
          isDefault,
        },
      });
      return config;
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error('Failed to update config:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return NextResponse.json(
          { error: 'Config not found' },
          { status: 404 }
        );
      }
    return NextResponse.json(
      { error: 'Failed to update config' },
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
    await prisma.aIConfig.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('Failed to delete config:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return NextResponse.json(
          { error: 'Config not found' },
          { status: 404 }
        );
      }
    return NextResponse.json(
      { error: 'Failed to delete config' },
      { status: 500 }
    );
  }
}

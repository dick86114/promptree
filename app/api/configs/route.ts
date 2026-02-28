import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function normalizeProvider(provider: string) {
  const p = (provider || '').trim();
  const lower = p.toLowerCase();
  if (p.includes('自定义') || lower === 'custom' || lower.includes('custom')) return 'custom';
  if (lower === 'openai' || lower.includes('openai')) return 'openai';
  if (lower === 'anthropic' || lower.includes('anthropic') || lower.includes('claude')) return 'anthropic';
  if (lower === 'gemini' || lower.includes('gemini')) return 'gemini';
  return lower || 'custom';
}

export async function GET() {
  try {
    const configs = await prisma.aIConfig.findMany({
      orderBy: [
        { isDefault: 'desc' },
        { provider: 'asc' },
        { id: 'asc' },
      ],
    });
    const byProvider = new Map<string, (typeof configs)[number]>();
    for (const config of configs) {
      const key = normalizeProvider(config.provider);
      if (!byProvider.has(key)) {
        byProvider.set(key, { ...config, provider: key });
      }
    }
    return NextResponse.json(Array.from(byProvider.values()));
  } catch (error) {
    console.error('Failed to fetch configs:', error);
    return NextResponse.json(
      { error: 'Failed to fetch configs' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { provider: rawProvider, baseUrl, apiKey, models, isDefault } = body;
    const provider = normalizeProvider(rawProvider);

    if (!provider || !baseUrl || !apiKey) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // If isDefault is true, we need to unset other defaults
    const result = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.aIConfig.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
      }

      const existing = await tx.aIConfig.findFirst({
        where: { provider },
        orderBy: { id: 'asc' },
      });

      const config = existing
        ? await tx.aIConfig.update({
            where: { id: existing.id },
            data: {
              provider,
              baseUrl,
              apiKey,
              models: models || [],
              isDefault: isDefault || false,
            },
          })
        : await tx.aIConfig.create({
            data: {
              provider,
              baseUrl,
              apiKey,
              models: models || [],
              isDefault: isDefault || false,
            },
          });
      return config;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Failed to create config:', error);
    return NextResponse.json(
      { error: 'Failed to create config' },
      { status: 500 }
    );
  }
}

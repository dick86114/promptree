import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getS3Object, deleteFromS3 } from '@/lib/s3'
import { Readable } from 'node:stream'
import { verifySession } from '@/lib/session';
import { cookies } from 'next/headers';

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

function inferContentType(key: string) {
  const lower = key.toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  return 'application/octet-stream'
}

function extractKeyFromUrl(url: string) {
  if (!url) return null
  const apiPrefix = '/api/images/'
  if (url.startsWith(apiPrefix)) return url.slice(apiPrefix.length)
  const uploadsPrefix = '/uploads/'
  if (url.startsWith(uploadsPrefix)) return url.slice(uploadsPrefix.length)
  return null
}

async function resolveS3Key(idOrKey: string) {
  const decoded = decodeURIComponent(idOrKey)
  if (decoded.includes('.')) return decoded
  const image = await prisma.image.findUnique({ where: { id: decoded } })
  if (!image) return decoded
  const key = extractKeyFromUrl(image.url)
  return key || decoded
}

async function serveKey(key: string, headOnly: boolean) {
  const s3Object = await getS3Object(key)
  if (!s3Object.Body) return new NextResponse('Image not found', { status: 404 })

  const headers = new Headers()
  const ct =
    s3Object.ContentType && s3Object.ContentType !== 'application/octet-stream'
      ? s3Object.ContentType
      : inferContentType(key)
  headers.set('Content-Type', ct)
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  if (s3Object.ETag) headers.set('ETag', s3Object.ETag)
  if (s3Object.LastModified) headers.set('Last-Modified', s3Object.LastModified.toUTCString())
  if (s3Object.ContentLength) headers.set('Content-Length', String(s3Object.ContentLength))

  if (headOnly) return new NextResponse(null, { status: 200, headers })

  const bodyStream = s3Object.Body as unknown as Readable
  const webStream = Readable.toWeb(bodyStream) as ReadableStream
  return new NextResponse(webStream, { status: 200, headers })
}

export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    const { id } = await ctx.params
    const key = await resolveS3Key(id)
    return await serveKey(key, false)
  } catch (error: unknown) {
    const err = error as { $metadata?: { httpStatusCode?: number }; name?: string; message?: string }
    const status = err.$metadata?.httpStatusCode
    if (status === 404 || err.name === 'NoSuchKey') return new NextResponse('Image not found', { status: 404 })
    return NextResponse.json({ error: err.message || 'Bad Gateway' }, { status: 502 })
  }
}

export async function HEAD(req: NextRequest, ctx: RouteContext) {
  try {
    const { id } = await ctx.params
    const key = await resolveS3Key(id)
    return await serveKey(key, true)
  } catch (error: unknown) {
    const err = error as { $metadata?: { httpStatusCode?: number }; name?: string }
    const status = err.$metadata?.httpStatusCode
    if (status === 404 || err.name === 'NoSuchKey') return new NextResponse(null, { status: 404 })
    return new NextResponse(null, { status: 502 })
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext) {
  const cookieStore = await cookies();
  const session = cookieStore.get('session')?.value;
  if (!session || !(await verifySession(session))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await ctx.params
    const image = await prisma.image.findUnique({ where: { id } })
    if (!image) return NextResponse.json({ error: '图片未找到' }, { status: 404 })

    const key = extractKeyFromUrl(image.url)
    if (key) {
      try {
        await deleteFromS3(key)
      } catch {}
    }

    await prisma.image.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '删除图片失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

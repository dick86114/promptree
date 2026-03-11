import { NextRequest, NextResponse } from 'next/server'
import { getS3Object } from '@/lib/s3'
import { Readable } from 'node:stream'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ path: string[] }> }

function inferContentType(key: string) {
  const lower = key.toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  return 'application/octet-stream'
}

async function handle(req: NextRequest, ctx: RouteContext, headOnly: boolean) {
  const { path } = await ctx.params
  const key = path.map((p) => decodeURIComponent(p)).join('/')

  const s3Object = await getS3Object(key)
  const body = s3Object.Body
  if (!body) return new NextResponse('Image not found', { status: 404 })

  const headers = new Headers()
  const ct = s3Object.ContentType && s3Object.ContentType !== 'application/octet-stream'
    ? s3Object.ContentType
    : inferContentType(key)
  headers.set('Content-Type', ct)
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  if (s3Object.ETag) headers.set('ETag', s3Object.ETag)
  if (s3Object.LastModified) headers.set('Last-Modified', s3Object.LastModified.toUTCString())
  if (s3Object.ContentLength) headers.set('Content-Length', String(s3Object.ContentLength))
  if (s3Object.AcceptRanges) headers.set('Accept-Ranges', s3Object.AcceptRanges)

  if (headOnly) return new NextResponse(null, { status: 200, headers })

  const bodyStream = body as unknown as Readable
  const webStream = Readable.toWeb(bodyStream) as ReadableStream
  return new NextResponse(webStream, { status: 200, headers })
}

export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    return await handle(req, ctx, false)
  } catch (error: unknown) {
    const err = error as { $metadata?: { httpStatusCode?: number }; name?: string; message?: string }
    const status = err.$metadata?.httpStatusCode
    if (status === 404 || err.name === 'NoSuchKey') return new NextResponse('Image not found', { status: 404 })
    return NextResponse.json({ error: err.message || 'Bad Gateway' }, { status: 502 })
  }
}

export async function HEAD(req: NextRequest, ctx: RouteContext) {
  try {
    return await handle(req, ctx, true)
  } catch (error: unknown) {
    const err = error as { $metadata?: { httpStatusCode?: number }; name?: string }
    const status = err.$metadata?.httpStatusCode
    if (status === 404 || err.name === 'NoSuchKey') return new NextResponse(null, { status: 404 })
    return new NextResponse(null, { status: 502 })
  }
}

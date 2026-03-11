import { NextRequest, NextResponse } from 'next/server'
import { buildGrsaiResultUrl, getGrsaiSupportedModels } from '@/lib/grsai'

function normalizeOpenAiModelsUrl(baseUrl: string) {
  const b = baseUrl.replace(/\/+$/, '')
  if (b.endsWith('/v1/models')) return b
  if (b.endsWith('/v1')) return `${b}/models`
  return `${b}/v1/models`
}

export async function POST(request: NextRequest) {
  try {
    const { apiKey, baseUrl, provider } = await request.json()
    const action = request.nextUrl.searchParams.get('action')

    if (typeof apiKey !== 'string' || !apiKey.trim()) {
      return NextResponse.json({ error: '缺少 API Key' }, { status: 400 })
    }
    if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
      return NextResponse.json({ error: '缺少 Base URL' }, { status: 400 })
    }
    try {
      new URL(baseUrl)
    } catch {
      return NextResponse.json({ error: 'Base URL 格式不正确' }, { status: 400 })
    }

    if (provider === 'grsai') {
      const url = buildGrsaiResultUrl(baseUrl)
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ id: '__promptree_test__' }),
      })

      if (!res.ok) {
        const text = await res.text()
        return NextResponse.json(
          { error: `Grsai 连接失败: ${res.status} ${res.statusText} ${text.slice(0, 200)}` },
          { status: 502 }
        )
      }

      if (action === 'list_models') {
        const models = getGrsaiSupportedModels().map((id) => ({ id }))
        return NextResponse.json({ models })
      }

      return NextResponse.json({ ok: true })
    }

    if (provider === 'aiping') {
        // Aiping uses standard OpenAI compatible endpoint, but let's be robust
        // Ensure we don't double append /v1 if user already included it, though provider-config-form sets it correctly now
        // But for testing, let's trust baseUrl + /models if it ends in /v1, or use normalizeOpenAiModelsUrl logic
        
        let modelsUrl = baseUrl.replace(/\/+$/, '');
        if (!modelsUrl.endsWith('/models')) {
            if (modelsUrl.endsWith('/v1')) {
                modelsUrl = `${modelsUrl}/models`;
            } else {
                modelsUrl = `${modelsUrl}/v1/models`;
            }
        }
        
        const res = await fetch(modelsUrl, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
            },
        });

        if (!res.ok) {
            const text = await res.text();
            return NextResponse.json(
                { error: `连接失败: ${res.status} ${res.statusText} ${text.slice(0, 200)}` },
                { status: 502 }
            );
        }

        const data: unknown = await res.json().catch(() => null);
        const list = data && typeof data === 'object' && 'data' in data ? (data as { data?: unknown }).data : null;
        if (Array.isArray(list)) {
            const models = list
                .filter((m) => m && typeof m === 'object' && 'id' in m && typeof (m as { id?: unknown }).id === 'string')
            return NextResponse.json({ models });
        }
        return NextResponse.json({ models: [] });
    }

    const modelsUrl = normalizeOpenAiModelsUrl(baseUrl)
    const res = await fetch(modelsUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
    })

    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json(
        { error: `连接失败: ${res.status} ${res.statusText} ${text.slice(0, 200)}` },
        { status: 502 }
      )
    }

    if (action === 'list_models') {
      const data: unknown = await res.json().catch(() => null)
      const list = data && typeof data === 'object' && 'data' in data ? (data as { data?: unknown }).data : null
      if (Array.isArray(list)) {
        // Return full model objects to allow frontend filtering
        const models = list
          .filter((m) => m && typeof m === 'object' && 'id' in m && typeof (m as { id?: unknown }).id === 'string')
        return NextResponse.json({ models })
      }
      return NextResponse.json({ models: [] })
    }

    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '连接失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

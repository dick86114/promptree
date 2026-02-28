import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const { apiKey, baseUrl, provider } = await request.json();

    if (!apiKey || !baseUrl) {
      return NextResponse.json(
        { error: '缺少必要参数: apiKey, baseUrl' },
        { status: 400 }
      );
    }

    let targetUrl = baseUrl.replace(/\/$/, '');
    
    // Normalize URL for OpenAI compatible APIs
    if (!targetUrl.endsWith('/v1')) {
        // Some users might provide base domain, try to be smart or strict?
        // Let's assume user provides correct base path for now, or append /v1 if missing and it's openai-like
        if (provider === 'openai' || provider === 'custom') {
             // Don't auto-append if user didn't ask for it, but for test/models it usually needs /models
        }
    }

    // Determine endpoint based on action
    let endpoint = '';
    if (action === 'list_models') {
        // Standard OpenAI models endpoint
        endpoint = `${targetUrl}/models`;
        
        // Special handling for providers that might differ?
        // Most OpenAI-compatible APIs support /v1/models
    } else {
        // Just test connection, maybe models is lightweight enough?
        // Or user profile?
        endpoint = `${targetUrl}/models`; 
    }

    console.log(`Testing connection to: ${endpoint}`);

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Connection test failed:', errorText);
        return NextResponse.json(
            { error: `连接失败 (${response.status}): ${errorText.substring(0, 200)}` },
            { status: response.status }
        );
    }

    const data = await response.json();
    
    // If action is list_models, format and return
    if (action === 'list_models') {
        // OpenAI format: { data: [ { id: 'gpt-4', ... } ] }
        let rawModels = [];
        if (data.data && Array.isArray(data.data)) {
            rawModels = data.data;
        } else if (Array.isArray(data)) {
            rawModels = data; // Some non-standard APIs
        }
        
        // Filter for image generation models
        // Keywords: dall-e, mj, midjourney, sd, stable-diffusion, flux, image, img, picture, art, draw
        // Added Chinese keywords and popular providers: doubao, jimeng, hunyuan, kolors, cogview, kling, wan
        const imageKeywords = [
            'dall', 'mj', 'midjourney', 'sd', 'stable', 'flux', 'img', 'image', 'pic', 'art', 'draw', 'paint',
            'doubao', 'jimeng', 'hunyuan', 'kolors', 'cogview', 'dream', 'canvas', 'kling', 'wan', '即梦'
        ];
        
        const models = rawModels.filter((m: any) => {
            const id = (m.id || '').toLowerCase();
            // Special check for gpt models (exclude them)
            if (id.includes('gpt') || id.includes('text') || id.includes('chat') || id.includes('turbo') || id.includes('claude') || id.includes('gemini')) {
                // Unless they explicitly say image (e.g. gpt-4-vision-preview is mostly chat but can see, but usually we want generation models)
                // Actually, some providers map 'gpt-4-dalle' or similar.
                // Let's stick to positive match first.
                
                // If it contains negative keywords, strictly check if it ALSO contains strong positive keywords
                const isChat = id.includes('gpt') || id.includes('claude') || id.includes('gemini') || id.includes('llama') || id.includes('qwen');
                if (isChat) {
                     return imageKeywords.some(k => id.includes(k));
                }
            }
            
            return imageKeywords.some(k => id.includes(k));
        });
        
        // If filtering removed everything (e.g. strict OpenAI only has dall-e), return those.
        // If nothing matches, maybe return all but warn? Or just return empty?
        // User asked "Only load models that can generate images".
        // So if empty, return empty.
        
        return NextResponse.json({ models });
    }

    return NextResponse.json({ success: true, message: '连接成功' });

  } catch (error: any) {
    console.error('Test connection error:', error);
    return NextResponse.json(
      { error: error.message || '连接测试发生错误' },
      { status: 500 }
    );
  }
}
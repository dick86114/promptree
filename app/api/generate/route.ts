import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { v4 as uuidv4 } from 'uuid';
import { getSignedDownloadUrl, uploadToS3 } from '@/lib/s3';
import { buildGrsaiDrawUrl, buildGrsaiResultUrl, mapToGrsaiAspectRatio, mapToGrsaiImageSize } from '@/lib/grsai';
import { buildOpenAIRequestBody } from '@/lib/openai-utils';
import { getModelCapabilities } from '@/lib/model-capabilities';
import { env } from '@/lib/env';

function normalizeReferenceImagesInput(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim())
    .slice(0, 4);
}

function normalizeOpenAiImagesEditsUrl(baseUrl: string) {
  const b = baseUrl.replace(/\/+$/, '');
  if (b.endsWith('/v1/images/edits')) return b;
  if (b.endsWith('/v1')) return `${b}/images/edits`;
  return `${b}/v1/images/edits`;
}

function extractS3KeyFromInternalImageUrl(url: string) {
  if (!url) return null;
  const apiPrefix = '/api/images/';
  if (url.startsWith(apiPrefix)) return url.slice(apiPrefix.length);
  const uploadsPrefix = '/uploads/';
  if (url.startsWith(uploadsPrefix)) return url.slice(uploadsPrefix.length);
  return null;
}

function getRequestOrigin(request: NextRequest) {
  const proto = request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.host;
  return `${proto}://${host}`;
}

function toAbsoluteUrl(request: NextRequest, url: string) {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return `${getRequestOrigin(request)}${url}`;
  return url;
}

async function toExternallyFetchableUrl(url: string) {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const key = extractS3KeyFromInternalImageUrl(url);
  if (!key) return url;
  return getSignedDownloadUrl(key, 60 * 60);
}

async function toExternallyPublicUrl(request: NextRequest, url: string) {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/images/') || url.startsWith('/uploads/')) return toAbsoluteUrl(request, url);
  const key = extractS3KeyFromInternalImageUrl(url);
  if (!key) return url;
  if (env.S3_PUBLIC_BASE_URL) return `${env.S3_PUBLIC_BASE_URL.replace(/\/+$/, '')}/${key}`;
  const endpoint = typeof env.S3_ENDPOINT === 'string' ? env.S3_ENDPOINT : '';
  const isProbablyPrivate = endpoint.includes('localhost') || endpoint.includes('127.0.0.1') || endpoint.includes('192.168.') || endpoint.includes('10.') || endpoint.includes('172.16.');
  if (!isProbablyPrivate && env.S3_BUCKET && env.S3_REGION) return `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com/${key}`;
  return getSignedDownloadUrl(key, 60 * 60);
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  try {
    const { prompt, negativePrompt, configId, versionId, model: requestedModel, width: requestedWidth, height: requestedHeight, referenceImages } = await request.json();

    const normalizedPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    const normalizedNegativePrompt = typeof negativePrompt === 'string' ? negativePrompt.trim() : '';

    if (!normalizedPrompt || !configId || !versionId) {
      return NextResponse.json(
        { error: '缺少必要参数: prompt, configId, versionId' },
        { status: 400 }
      );
    }

    // 1. 获取 AI 配置
    const config = await prisma.aIConfig.findUnique({
      where: { id: configId },
    });

    if (!config) {
      return NextResponse.json(
        { error: '未找到 AI 配置' },
        { status: 404 }
      );
    }

    const referenceImageUrls = normalizeReferenceImagesInput(referenceImages);

    const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    
    const downloadAndGetBuffer = async (url: string) => {
      const imageResponse = await fetch(url);
      if (!imageResponse.ok) {
        throw new Error('无法下载生成的图片');
      }
      const arrayBuffer = await imageResponse.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const contentType = imageResponse.headers.get('content-type');
      let extension = '.png';
      if (contentType === 'image/jpeg') extension = '.jpg';
      else if (contentType === 'image/webp') extension = '.webp';
      const uploadContentType =
        extension === '.jpg' ? 'image/jpeg' : (extension === '.webp' ? 'image/webp' : 'image/png');
      return { buffer, extension, uploadContentType };
    };
    
    // 优先使用前端传递的模型，否则从配置中获取
    let model = requestedModel || 'dall-e-3';
    if (!requestedModel && Array.isArray(config.models) && config.models.length > 0) {
        const firstModel = config.models[0];
        if (typeof firstModel === 'string') {
            model = firstModel;
        } else if (firstModel && typeof firstModel === 'object' && 'id' in firstModel) {
            const modelId = (firstModel as { id?: unknown }).id;
            if (typeof modelId === 'string') model = modelId;
        }
    }

    // 处理尺寸
    let width = requestedWidth || 1024;
    let height = requestedHeight || 1024;

    let buffer: Buffer | null = null;
    let extension = '.png';
    let uploadContentType = 'image/png';
    let hasGeneratedBuffer = false;

    const caps = getModelCapabilities({ provider: config.provider, model });
    const needsPublicUrls = caps.strategy === 'mj_prompt' || caps.strategy === 'grsai_urls';
    const externalReferenceImageUrls = needsPublicUrls
      ? await Promise.all(referenceImageUrls.map((u) => toExternallyPublicUrl(request, u)))
      : await Promise.all(referenceImageUrls.map((u) => toExternallyFetchableUrl(toAbsoluteUrl(request, u))));

    if (config.provider === 'grsai') {
      const drawUrl = buildGrsaiDrawUrl(config.baseUrl);
      const resultUrl = buildGrsaiResultUrl(config.baseUrl);
      const aspectRatio = mapToGrsaiAspectRatio(width, height);
      const imageSize = mapToGrsaiImageSize(width, height);
      const supportsImageSize = [
        'nano-banana-2',
        'nano-banana-pro',
        'nano-banana-pro-vt',
        'nano-banana-pro-cl',
        'nano-banana-pro-vip',
        'nano-banana-pro-4k-vip',
      ].includes(model);
      const grsaiBody: Record<string, unknown> = {
        model,
        prompt: normalizedPrompt,
        aspectRatio,
        webHook: '-1',
        // shutProgress: true, // Remove to use default behavior
      };
      if (supportsImageSize) grsaiBody.imageSize = imageSize;

      if (externalReferenceImageUrls.length > 0) {
        grsaiBody.urls = externalReferenceImageUrls;
      }

      const drawRes = await fetch(drawUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(grsaiBody),
      });

      if (!drawRes.ok) {
        const text = await drawRes.text();
        return NextResponse.json(
          { error: `Grsai 请求失败: ${drawRes.status} ${drawRes.statusText} ${text.slice(0, 200)}` },
          { status: drawRes.status }
        );
      }

      const contentType = drawRes.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await drawRes.text();
        return NextResponse.json(
          { error: `Grsai API 返回非 JSON 数据 (可能是 URL 配置错误): ${text.slice(0, 200)}` },
          { status: 502 }
        );
      }

      let currentTaskId: string;
      try {
        const drawJson: unknown = await drawRes.json();

        const code =
          drawJson &&
          typeof drawJson === 'object' &&
          'code' in drawJson &&
          typeof (drawJson as { code?: unknown }).code === 'number'
            ? (drawJson as { code: number }).code
            : null;

        if (code !== 0) {
          const msg =
            drawJson &&
            typeof drawJson === 'object' &&
            ('msg' in drawJson || 'message' in drawJson) &&
            (typeof (drawJson as { msg?: unknown }).msg === 'string' || typeof (drawJson as { message?: unknown }).message === 'string')
              ? (typeof (drawJson as { msg?: unknown }).msg === 'string'
                  ? (drawJson as { msg: string }).msg
                  : (drawJson as { message: string }).message)
              : '未知错误';
          return NextResponse.json(
            { error: `Grsai API 错误: ${msg} (Code: ${typeof code === 'number' ? code : 'unknown'})` },
            { status: 502 }
          );
        }

        const data =
          drawJson && typeof drawJson === 'object' && 'data' in drawJson
            ? (drawJson as { data?: unknown }).data
            : null;

        const taskIdCandidate =
          (data && typeof data === 'object' && 'id' in data ? (data as { id?: unknown }).id : undefined) ??
          (drawJson && typeof drawJson === 'object' && 'id' in drawJson ? (drawJson as { id?: unknown }).id : undefined) ??
          (data && typeof data === 'object' && 'task_id' in data ? (data as { task_id?: unknown }).task_id : undefined) ??
          (drawJson && typeof drawJson === 'object' && 'task_id' in drawJson ? (drawJson as { task_id?: unknown }).task_id : undefined);

        const taskId = typeof taskIdCandidate === 'string' ? taskIdCandidate : taskIdCandidate ? String(taskIdCandidate) : null;

        if (!taskId) {
          return NextResponse.json(
            { error: `Grsai 返回格式不正确，未获取到任务 id。响应: ${JSON.stringify(drawJson).slice(0, 200)}` },
            { status: 502 }
          );
        }
        currentTaskId = taskId;
      } catch {
        const text = await drawRes.text().catch(() => '无法读取响应内容');
        return NextResponse.json(
          { error: `Grsai 响应解析失败: ${text.slice(0, 200)}` },
          { status: 502 }
        );
      }
      
      let finalUrl: string | null = null;
      for (let i = 0; i < 40; i++) {
        const r = await fetch(resultUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({ id: currentTaskId }),
        });

        if (!r.ok) {
          const text = await r.text();
          return NextResponse.json(
            { error: `Grsai 获取结果失败: ${r.status} ${r.statusText} ${text.slice(0, 200)}` },
            { status: r.status }
          );
        }

        const resultContentType = r.headers.get('content-type');
        if (!resultContentType || !resultContentType.includes('application/json')) {
          const text = await r.text();
          return NextResponse.json(
            { error: `Grsai 结果 API 返回非 JSON 数据: ${text.slice(0, 200)}` },
            { status: 502 }
          );
        }

        let resultJson: unknown;
        try {
          resultJson = await r.json();
        } catch {
          const text = await r.text().catch(() => '无法读取响应内容');
          return NextResponse.json(
            { error: `Grsai 结果响应解析失败: ${text.slice(0, 200)}` },
            { status: 502 }
          );
        }

        const codeOk =
          resultJson &&
          typeof resultJson === 'object' &&
          'code' in resultJson &&
          typeof (resultJson as { code?: unknown }).code === 'number' &&
          (resultJson as { code: number }).code === 0;

        if (!codeOk) {
          const message =
            resultJson && typeof resultJson === 'object' && 'msg' in resultJson && typeof (resultJson as { msg?: unknown }).msg === 'string'
              ? (resultJson as { msg: string }).msg
              : 'Grsai 返回错误';
          return NextResponse.json({ error: message }, { status: 502 });
        }

        const data = (resultJson as { data?: unknown }).data;
        const status =
          data && typeof data === 'object' && 'status' in data && typeof (data as { status?: unknown }).status === 'string'
            ? (data as { status: string }).status
            : null;

        if (status === 'succeeded') {
          const results = data && typeof data === 'object' && 'results' in data ? (data as { results?: unknown }).results : null;
          if (Array.isArray(results) && results.length > 0) {
            const first = results[0] as { url?: unknown };
            if (first && typeof first.url === 'string' && first.url) {
              finalUrl = first.url;
              break;
            }
          }
          return NextResponse.json({ error: 'Grsai 结果缺少图片 URL' }, { status: 502 });
        }

        if (status === 'failed') {
          const err =
            data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
              ? (data as { error: string }).error
              : '生成失败';
          const failureReason =
            data && typeof data === 'object' && 'failure_reason' in data && typeof (data as { failure_reason?: unknown }).failure_reason === 'string'
              ? (data as { failure_reason: string }).failure_reason
              : '';
          
          let errorMessage = failureReason ? `${failureReason}: ${err}` : err;
          
          // Translate moderation errors
          if (errorMessage.includes('output_moderation') || errorMessage.includes('policy') || errorMessage.includes('nsfw')) {
             errorMessage = `内容触发了安全审查 (${errorMessage})。请尝试修改提示词或更换参考图。`;
          }

          return NextResponse.json(
            { error: errorMessage },
            { status: 500 }
          );
        }

        await sleep(1500);
      }

      if (!finalUrl) {
        return NextResponse.json(
          { error: 'Grsai 生成超时，请稍后重试' },
          { status: 504 }
        );
      }

      const downloaded = await downloadAndGetBuffer(finalUrl);
      buffer = downloaded.buffer;
      extension = downloaded.extension;
      uploadContentType = downloaded.uploadContentType;
      hasGeneratedBuffer = true;
    } else {
      let baseUrl = config.baseUrl.replace(/\/$/, '');

      if (baseUrl.endsWith('/v1/images/generations')) {
      } else if (baseUrl.endsWith('/v1')) {
        baseUrl = `${baseUrl}/images/generations`;
      } else {
        baseUrl = `${baseUrl}/v1/images/generations`;
      }

      const apiUrl = baseUrl;

      const { requestBody: builtRequestBody, finalSize, finalWidth, finalHeight } = buildOpenAIRequestBody(
        normalizedPrompt,
        model,
        requestedWidth, // Pass the raw requested values for validation
        requestedHeight,
        normalizedNegativePrompt
      );
      
      const requestBody = { ...builtRequestBody };

      
      // Update dimensions to match what was actually requested (e.g. DALL-E 3 adjustments)
      // size = finalSize; // Removed unused variable
      width = finalWidth;
      height = finalHeight;

      if (externalReferenceImageUrls.length > 0) {
        if (config.provider === 'openai' && model.toLowerCase().includes('dall-e-3')) {
          return NextResponse.json(
            { error: 'OpenAI DALL-E 3 模型不支持参考图生图，请移除参考图或更换模型。' },
            { status: 400 }
          );
        }
        if (!caps.supportsImg2Img) {
          return NextResponse.json(
            { error: '当前服务商/模型不支持参考图生图，请移除参考图或更换模型。' },
            { status: 400 }
          );
        }
        if (externalReferenceImageUrls.length > caps.maxReferenceImages) {
          return NextResponse.json(
            { error: `当前服务商/模型最多支持 ${caps.maxReferenceImages} 张参考图，请删减后重试。` },
            { status: 400 }
          );
        }
      }

      const generateViaOpenAiEdits = async (refUrl: string) => {
        const editsUrl = normalizeOpenAiImagesEditsUrl(config.baseUrl);

        const imageResponse = await fetch(refUrl);
        if (!imageResponse.ok) {
          const text = await imageResponse.text().catch(() => '');
          throw new Error(`参考图下载失败: ${imageResponse.status} ${imageResponse.statusText} ${text.slice(0, 200)}`);
        }

        const mime = imageResponse.headers.get('content-type') || 'image/png';
        const imageArrayBuffer = await imageResponse.arrayBuffer();
        const imageBlob = new Blob([imageArrayBuffer], { type: mime });

        const form = new FormData();
        form.append('image', imageBlob, 'reference.png');
        form.append('prompt', normalizedPrompt);
        form.append('model', model);
        form.append('n', '1');
        if (finalSize) form.append('size', finalSize);
        if (normalizedNegativePrompt) form.append('negative_prompt', normalizedNegativePrompt);

        const editRes = await fetch(editsUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${config.apiKey}`,
          },
          body: form,
        });

        if (!editRes.ok) {
          const text = await editRes.text();
          const maybeUnsupported =
            editRes.status === 404 ||
            editRes.status === 405 ||
            text.toLowerCase().includes('not found') ||
            text.toLowerCase().includes('unsupported');

          const msg = maybeUnsupported
            ? '当前服务商/模型不支持参考图生图，请移除参考图或更换模型。'
            : `参考图生图失败: ${editRes.status} ${editRes.statusText} ${text.slice(0, 200)}`;

          const err = new Error(msg);
          (err as { status?: number }).status = maybeUnsupported ? 400 : 502;
          throw err;
        }

        const editContentType = editRes.headers.get('content-type');
        if (!editContentType || !editContentType.includes('application/json')) {
          const text = await editRes.text();
          const err = new Error(`参考图生图接口返回非 JSON 数据: ${text.slice(0, 200)}`);
          (err as { status?: number }).status = 502;
          throw err;
        }

        const editData: unknown = await editRes.json();
        const editList = editData && typeof editData === 'object' && 'data' in editData ? (editData as { data?: unknown }).data : null;
        if (!Array.isArray(editList) || editList.length === 0) {
          const err = new Error('参考图生图接口返回空结果');
          (err as { status?: number }).status = 502;
          throw err;
        }

        const editResult = editList[0] as { b64_json?: string; url?: string };
        if (editResult.b64_json) {
          return { buffer: Buffer.from(editResult.b64_json, 'base64'), extension: '.png', uploadContentType: 'image/png' };
        }
        if (editResult.url) {
          return downloadAndGetBuffer(editResult.url);
        }

        const err = new Error('参考图生图接口响应缺少 b64_json 或 url');
        (err as { status?: number }).status = 502;
        throw err;
      };
      
      if (config.provider === 'aiping') {
        if (externalReferenceImageUrls.length > 0 && caps.strategy === 'openai_edits') {
          try {
            const edited = await generateViaOpenAiEdits(externalReferenceImageUrls[0]);
            buffer = edited.buffer;
            extension = edited.extension;
            uploadContentType = edited.uploadContentType;
            hasGeneratedBuffer = true;
          } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '参考图生图失败';
            const status = e && typeof e === 'object' && 'status' in e && typeof (e as { status?: unknown }).status === 'number'
              ? (e as { status: number }).status
              : 502;
            return NextResponse.json({ error: message }, { status });
          }
        }

        const aipingBody = {
          model: model,
          input: {
            prompt: normalizedPrompt,
            ...(normalizedNegativePrompt ? { negative_prompt: normalizedNegativePrompt } : {})
          },
          parameters: {
            n: 1,
            size: `${width}x${height}`
          }
        };

        if (externalReferenceImageUrls.length > 0 && caps.strategy === 'mj_prompt') {
          aipingBody.input.prompt = `${externalReferenceImageUrls.join(' ')} ${normalizedPrompt}`;
        }

        if (!hasGeneratedBuffer) {
          const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${config.apiKey}`,
            },
            body: JSON.stringify(aipingBody),
          });

          if (!response.ok) {
            // ... copy error handling logic ...
            const errorText = await response.text();
            let errorData: unknown;
            try {
              errorData = JSON.parse(errorText);
            } catch {
              errorData = { error: { message: errorText } };
            }

            const code =
              errorData && typeof errorData === 'object' && 'error' in errorData && (errorData as { error?: unknown }).error &&
              typeof (errorData as { error?: unknown }).error === 'object' &&
              'code' in ((errorData as { error?: unknown }).error as { code?: unknown })
                ? (((errorData as { error?: unknown }).error as { code?: unknown }).code as unknown)
                : undefined;

            if (
              code === 'insufficient_quota' ||
              code === 'billing_hard_limit_reached' ||
              response.status === 402
            ) {
              return NextResponse.json(
                { error: `API 余额不足或额度超限 (Code: ${typeof code === 'string' ? code : response.status})` },
                { status: 402 }
              );
            }

            const message =
              errorData && typeof errorData === 'object' && 'error' in errorData &&
              (errorData as { error?: unknown }).error &&
              typeof (errorData as { error?: unknown }).error === 'object' &&
              'message' in ((errorData as { error?: unknown }).error as { message?: unknown }) &&
              typeof ((errorData as { error?: unknown }).error as { message?: unknown }).message === 'string'
                ? (((errorData as { error?: unknown }).error as { message: string }).message)
                : `API 请求失败: ${response.status} ${response.statusText} - ${errorText.slice(0, 200)}`;

            return NextResponse.json(
              { error: message },
              { status: response.status }
            );
          }
        
          const contentType = response.headers.get('content-type');
          if (!contentType || !contentType.includes('application/json')) {
            const text = await response.text();
            return NextResponse.json(
              { error: `API 返回非 JSON 数据: ${text.slice(0, 100)}...` },
              { status: 502 }
            );
          }

          const data: unknown = await response.json();
          if (!data || typeof data !== 'object' || !('data' in data)) {
            throw new Error('API 返回的数据格式不正确，缺少 data 数组或数组为空');
          }

          const dataList = (data as { data?: unknown }).data;
          if (!Array.isArray(dataList) || dataList.length === 0) {
            throw new Error('API 返回的数据格式不正确，缺少 data 数组或数组为空');
          }

          const result = dataList[0] as { b64_json?: string; url?: string };
        
          if (result.b64_json) {
            buffer = Buffer.from(result.b64_json, 'base64');
            extension = '.png';
            uploadContentType = 'image/png';
            hasGeneratedBuffer = true;
          } else if (result.url) {
            const downloaded = await downloadAndGetBuffer(result.url);
            buffer = downloaded.buffer;
            extension = downloaded.extension;
            uploadContentType = downloaded.uploadContentType;
            hasGeneratedBuffer = true;
          } else {
            throw new Error('API 响应格式不正确，缺少 b64_json 或 url');
          }
        }

    } else {
      // Standard OpenAI / Other Providers
      if (externalReferenceImageUrls.length > 0) {
        if (caps.strategy === 'mj_prompt') {
          if (requestBody && typeof requestBody === 'object' && 'prompt' in requestBody) {
            (requestBody as { prompt?: unknown }).prompt = `${externalReferenceImageUrls.join(' ')} ${normalizedPrompt}`;
          }
        } else if (caps.strategy === 'openai_edits') {
          try {
            const edited = await generateViaOpenAiEdits(externalReferenceImageUrls[0]);
            buffer = edited.buffer;
            extension = edited.extension;
            uploadContentType = edited.uploadContentType;
            hasGeneratedBuffer = true;
          } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '参考图生图失败';
            const status = e && typeof e === 'object' && 'status' in e && typeof (e as { status?: unknown }).status === 'number'
              ? (e as { status: number }).status
              : 502;
            return NextResponse.json({ error: message }, { status });
          }
        } else {
          return NextResponse.json(
            { error: '当前服务商/模型不支持参考图生图，请移除参考图或更换模型。' },
            { status: 400 }
          );
        }
      }

      if (!hasGeneratedBuffer) {
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const errorText = await response.text();
          let errorData: unknown;
          try {
            errorData = JSON.parse(errorText);
          } catch {
            errorData = { error: { message: errorText } };
          }
          
          const message =
            errorData && typeof errorData === 'object' && 'error' in errorData &&
            (errorData as { error?: unknown }).error &&
            typeof (errorData as { error?: unknown }).error === 'object' &&
            'message' in ((errorData as { error?: unknown }).error as { message?: unknown }) &&
            typeof ((errorData as { error?: unknown }).error as { message?: unknown }).message === 'string'
              ? (((errorData as { error?: unknown }).error as { message: string }).message)
              : `API 请求失败: ${response.status} ${response.statusText} - ${errorText.slice(0, 200)}`;

          return NextResponse.json(
            { error: message },
            { status: response.status }
          );
        }
        
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await response.text();
          return NextResponse.json(
            { error: `API 返回非 JSON 数据: ${text.slice(0, 100)}...` },
            { status: 502 }
          );
        }

        const data: unknown = await response.json();
        if (!data || typeof data !== 'object' || !('data' in data)) {
          throw new Error('API 返回的数据格式不正确，缺少 data 数组或数组为空');
        }

        const dataList = (data as { data?: unknown }).data;
        if (!Array.isArray(dataList) || dataList.length === 0) {
          throw new Error('API 返回的数据格式不正确，缺少 data 数组或数组为空');
        }

        const result = dataList[0] as { b64_json?: string; url?: string };
        if (result.b64_json) {
          buffer = Buffer.from(result.b64_json, 'base64');
          extension = '.png';
          uploadContentType = 'image/png';
          hasGeneratedBuffer = true;
        } else if (result.url) {
          const downloaded = await downloadAndGetBuffer(result.url);
          buffer = downloaded.buffer;
          extension = downloaded.extension;
          uploadContentType = downloaded.uploadContentType;
          hasGeneratedBuffer = true;
        } else {
          throw new Error('API 响应格式不正确，缺少 b64_json 或 url');
        }
      }
    }
    }

    if (!buffer) {
      throw new Error('生成失败');
    }

    const endTime = Date.now();
    const duration = endTime - startTime;

    const filename = `${uuidv4()}${extension}`;
    await uploadToS3(filename, buffer, uploadContentType);

    const imageUrl = `/api/images/${filename}`;

    // 6. 创建数据库记录，并更新 Version 的 updatedAt
    const sizeKB = buffer.length / 1024;
    
    const image = await prisma.image.create({
      data: {
        url: imageUrl,
        versionId: versionId,
        width: width,
        height: height,
        sizeKB: parseFloat(sizeKB.toFixed(2)),
        duration: duration,
      },
    });

    // Update version's updatedAt
    await prisma.version.update({
        where: { id: versionId },
        data: { updatedAt: new Date() }
    });

    return NextResponse.json({
      ...image,
      img2img: referenceImageUrls.length > 0 ? {
        provider: config.provider,
        model,
        strategy: caps.strategy,
        referenceCount: referenceImageUrls.length,
      } : null
    });

  } catch (error: unknown) {
    console.error('生成图片失败:', error);
    const message = error instanceof Error ? error.message : '生成图片失败';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  try {
    const { prompt, negativePrompt, configId, versionId, model: requestedModel, width: requestedWidth, height: requestedHeight } = await request.json();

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

    // 2. 准备请求参数
    let baseUrl = config.baseUrl.replace(/\/$/, '');
    
    // 如果 baseUrl 已经包含了 /v1 或 /v1/images/generations，需要智能处理
    // 许多用户会直接复制带 v1 的地址
    if (baseUrl.endsWith('/v1/images/generations')) {
        // do nothing
    } else if (baseUrl.endsWith('/v1')) {
        baseUrl = `${baseUrl}/images/generations`;
    } else {
        baseUrl = `${baseUrl}/v1/images/generations`;
    }
    
    const apiUrl = baseUrl;
    
    // 优先使用前端传递的模型，否则从配置中获取
    let model = requestedModel || 'dall-e-3';
    if (!requestedModel && Array.isArray(config.models) && config.models.length > 0) {
        model = typeof config.models[0] === 'string' ? config.models[0] : (config.models[0] as any).id || 'dall-e-3';
    }

    // 处理尺寸
    let width = requestedWidth || 1024;
    let height = requestedHeight || 1024;
    let size = `${width}x${height}`;

    // 3. 构造请求体
    const requestBody: any = {
      prompt: normalizedPrompt,
      model,
      n: 1,
    };

    // 根据模型特定逻辑处理参数
    const isDallE3 = model.toLowerCase().includes('dall-e-3');
    
    if (isDallE3) {
      // DALL-E 3 特殊处理：仅支持 1024x1024, 1024x1792, 1792x1024
      const ratio = width / height;
      if (ratio > 1.3) { // Landscape (e.g. 16:9, 3:2, 4:3)
          width = 1792;
          height = 1024;
          size = "1792x1024";
      } else if (ratio < 0.7) { // Portrait (e.g. 9:16, 3:4)
          width = 1024;
          height = 1792;
          size = "1024x1792";
      } else { // Square
          width = 1024;
          height = 1024;
          size = "1024x1024";
      }
      requestBody.size = size;
      requestBody.quality = "standard"; // 可选: standard 或 hd
      // DALL-E 3 不支持 negative_prompt，显式忽略
    } else {
      // 其他模型（如 SD, MJ 代理等）通常支持 negative_prompt
      if (normalizedNegativePrompt) {
        requestBody.negative_prompt = normalizedNegativePrompt;
      }
      
      // 尝试同时发送 size 和 width/height 以兼容不同下游
      requestBody.size = size;
      requestBody.width = width;
      requestBody.height = height;
    }

    console.log('Generating image with config:', { apiUrl, model, prompt: normalizedPrompt, size });
    console.log('Request Payload:', JSON.stringify(requestBody, null, 2));
    
    // 4. 调用 AI 提供商 API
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
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { error: { message: errorText } };
      }
      
      console.error('AI API Error:', errorData);
      return NextResponse.json(
        { error: errorData.error?.message || `API 请求失败: ${response.status} ${response.statusText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log('API Response Data:', JSON.stringify(data, null, 2));

    if (!data || !data.data || !Array.isArray(data.data) || data.data.length === 0) {
        throw new Error('API 返回的数据格式不正确，缺少 data 数组或数组为空');
    }

    const result = data.data[0];
    
    let buffer: Buffer;
    let extension = '.png'; // 默认为 png

    // 4. 处理响应 (b64_json 或 url)
    if (result.b64_json) {
      buffer = Buffer.from(result.b64_json, 'base64');
    } else if (result.url) {
      const imageResponse = await fetch(result.url);
      if (!imageResponse.ok) {
        throw new Error('无法下载生成的图片');
      }
      const arrayBuffer = await imageResponse.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
      
      // 尝试从 Content-Type 获取扩展名
      const contentType = imageResponse.headers.get('content-type');
      if (contentType === 'image/jpeg') extension = '.jpg';
      else if (contentType === 'image/webp') extension = '.webp';
    } else {
      throw new Error('API 响应格式不正确，缺少 b64_json 或 url');
    }

    // 5. 保存文件
    const filename = `${uuidv4()}${extension}`;
    const uploadDir = path.join(process.cwd(), 'public/uploads');
    
    try {
      await fs.access(uploadDir);
    } catch {
      await fs.mkdir(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, filename);
    await fs.writeFile(filePath, buffer);

    const imageUrl = `/uploads/${filename}`;

    // 6. 创建数据库记录
    const sizeKB = buffer.length / 1024;
    
    const image = await prisma.image.create({
      data: {
        url: imageUrl,
        versionId: versionId,
        width: width,
        height: height,
        sizeKB: parseFloat(sizeKB.toFixed(2)),
      },
    });

    return NextResponse.json(image);

  } catch (error: any) {
    console.error('生成图片失败:', error);
    return NextResponse.json(
      { error: error.message || '生成图片失败' },
      { status: 500 }
    );
  }
}

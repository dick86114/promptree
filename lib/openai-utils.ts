
export interface OpenAIRequestBody {
  prompt: string;
  model: string;
  n: number;
  size?: string;
  quality?: string;
  negative_prompt?: string;
  width?: number;
  height?: number;
  [key: string]: unknown;
}

export function buildOpenAIRequestBody(
  prompt: string,
  model: string,
  width?: number,
  height?: number,
  negativePrompt?: string,
  size?: string
): { requestBody: OpenAIRequestBody; finalSize: string; finalWidth: number; finalHeight: number } {
  const isDallE3 = model.toLowerCase().includes('dall-e-3');
  
  // 默认值处理
  let finalWidth = width || 1024;
  let finalHeight = height || 1024;
  let finalSize = size || `${finalWidth}x${finalHeight}`;

  const requestBody: OpenAIRequestBody = {
    prompt,
    model,
    n: 1,
  };

  if (isDallE3) {
    if (width && height) {
      const ratio = width / height;
      if (ratio > 1.3) {
        finalWidth = 1792;
        finalHeight = 1024;
        finalSize = "1792x1024";
      } else if (ratio < 0.7) {
        finalWidth = 1024;
        finalHeight = 1792;
        finalSize = "1024x1792";
      } else {
        finalWidth = 1024;
        finalHeight = 1024;
        finalSize = "1024x1024";
      }
    } else if (!size) {
       // 如果没有 width/height 也没有 size，默认 1024x1024
       finalWidth = 1024;
       finalHeight = 1024;
       finalSize = "1024x1024";
    }
    
    requestBody.size = finalSize;
    requestBody.quality = "standard";
    
    // DALL-E 3 不支持 negative_prompt，虽然部分接口可能忽略，但为了严谨这里不添加
  } else {
    // 非 DALL-E 3 模型处理
    // 如果用户传递了 width/height，自动转换为 size 参数
    // 不再抛出错误，而是自动兼容
    // 但请求体中必须只包含 size，不包含 width/height，以避免 422 错误
    
    // finalSize 已在开头根据 width/height/size 计算得出
    // 即使 width/height 存在，也只使用 finalSize

    // 部分模型不支持 negative_prompt，如果为空，不要发送该字段
    // 某些服务商（如 Jimeng/Volces）如果收到不支持的参数可能会报错 400 validation_error
    // 只有当 negativePrompt 有值时才发送
    if (negativePrompt) {
      // 检查模型名称，对于已知不支持 negative_prompt 的模型（如 doubao / jimeng 等），不要发送该参数
      const lowerModel = model.toLowerCase();
      const unsupportedNegativePromptModels = [
          'doubao', 
          'jimeng', 
          'cv3', // CogView3
          'cogview',
          'qwen-vl', // Usually VL models don't support negative prompt in simple image gen
          'wan-x' // Wanx
      ];
      
      const isUnsupported = unsupportedNegativePromptModels.some(m => lowerModel.includes(m));
      
      if (!isUnsupported) {
          requestBody.negative_prompt = negativePrompt;
      }
    }

    requestBody.size = finalSize;
    // 非 DALL-E 3 模型不应发送 quality 参数
    // 如果之前有 quality，需要确保它没有被包含在 requestBody 中
    // 当前实现确实只包含了 prompt, model, n, negative_prompt, size
    // 没有 quality，这是正确的
  }

  return { requestBody, finalSize, finalWidth, finalHeight };
}

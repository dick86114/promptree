# 项目协作规则

1. 生图模型筛选规则需要同时覆盖英文与中文关键词（例如“即梦”等），避免仅依赖英文关键词导致漏筛。
   - **核心关键词**: `dall-e`, `dalle`, `diffusion`, `stable-diffusion`, `sdxl`, `sd3`, `flux`, `midjourney`, `mj`
   - **通用关键词**: `image`, `paint`, `draw`, `art`, `picture`, `vision`
   - **厂商特定关键词**:
     - 字节跳动: `doubao`, `seedream`
     - 快手: `kling`, `kolors`
     - 阿里: `qwen-image`, `qwen-vl`, `wan`, `wan2.5`
     - 腾讯: `hunyuan`, `hunyuanimage`
     - 智谱: `glm-image`, `cogview`
     - 即梦: `jimeng`, `即梦`, `nano-banana`
2. 不要擅自修改用户约定的本地服务端口；以用户指定端口为准（如 1953）。
3. 调用 OpenAI 兼容的生图接口时，非 DALL-E 3 模型应只发送 `size` 参数，避免同时发送 `width` 和 `height`，以防止部分严格校验的服务商（如 aiping）报错 422。

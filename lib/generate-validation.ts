export function getGenerateValidationError(input: {
  prompt: string
  configId: string
  model: string
  versionId: string
}) {
  if (!input.prompt || input.prompt.trim().length === 0) return "请输入提示词"
  if (!input.configId) return "请选择服务商"
  if (!input.model) return "请选择模型"
  if (!input.versionId) return "缺少版本信息"
  return null
}


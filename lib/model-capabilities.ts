export type Img2ImgStrategy = 'none' | 'grsai_urls' | 'openai_edits' | 'mj_prompt' | 'unknown'

export type ModelCapabilities = {
  supportsImg2Img: boolean
  maxReferenceImages: number
  strategy: Img2ImgStrategy
}

export function getModelCapabilities(input: { provider?: string | null; model?: string | null }): ModelCapabilities {
  const provider = (input.provider || '').toLowerCase()
  const model = (input.model || '').toLowerCase()

  if (!provider || !model) return { supportsImg2Img: false, maxReferenceImages: 0, strategy: 'unknown' }

  if (provider === 'grsai') return { supportsImg2Img: true, maxReferenceImages: 4, strategy: 'grsai_urls' }

  if (provider === 'openai') {
    if (model.includes('dall-e-3') || model.includes('dalle-3')) {
      return { supportsImg2Img: false, maxReferenceImages: 0, strategy: 'none' }
    }
    if (model.includes('dall-e-2') || model.includes('dalle-2')) {
      return { supportsImg2Img: true, maxReferenceImages: 1, strategy: 'openai_edits' }
    }
    return { supportsImg2Img: true, maxReferenceImages: 1, strategy: 'openai_edits' }
  }

  if (provider === 'midjourney' || model.includes('midjourney') || model.includes('mj')) {
    return { supportsImg2Img: true, maxReferenceImages: 4, strategy: 'mj_prompt' }
  }

  if (provider === 'custom' || provider === 'custom_new') {
    if (model.includes('midjourney') || model.includes('mj')) {
      return { supportsImg2Img: true, maxReferenceImages: 4, strategy: 'mj_prompt' }
    }
    return { supportsImg2Img: true, maxReferenceImages: 1, strategy: 'openai_edits' }
  }

  if (provider === 'aiping') {
    if (model.includes('midjourney') || model.includes('mj')) {
      return { supportsImg2Img: true, maxReferenceImages: 4, strategy: 'mj_prompt' }
    }
    return { supportsImg2Img: true, maxReferenceImages: 1, strategy: 'openai_edits' }
  }

  return { supportsImg2Img: true, maxReferenceImages: 1, strategy: 'openai_edits' }
}

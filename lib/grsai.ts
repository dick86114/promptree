export type GrsaiAspectRatio =
  | "auto"
  | "1:1"
  | "16:9"
  | "9:16"
  | "4:3"
  | "3:4"
  | "3:2"
  | "2:3"
  | "5:4"
  | "4:5"
  | "21:9"

export type GrsaiImageSize = "1K" | "2K" | "4K"

export const GRSaiSupportedModels = [
  "nano-banana-2",
  "nano-banana-fast",
  "nano-banana",
  "nano-banana-pro",
  "nano-banana-pro-vt",
  "nano-banana-pro-cl",
  "nano-banana-pro-vip",
  "nano-banana-pro-4k-vip",
] as const

export type GrsaiModelId = (typeof GRSaiSupportedModels)[number]

export function getGrsaiSupportedModels() {
  return [...GRSaiSupportedModels]
}

export function normalizeGrsaiBaseUrl(baseUrl: string) {
  const trimmed = baseUrl.replace(/\/+$/, "")
  return trimmed
    .replace(/\/v1\/draw\/nano-banana$/, "")
    .replace(/\/v1\/draw\/result$/, "")
    .replace(/\/v1beta\/models\/.*$/, "")
}

export function buildGrsaiDrawUrl(baseUrl: string) {
  const b = normalizeGrsaiBaseUrl(baseUrl)
  if (b.endsWith("/v1/draw/nano-banana")) return b
  if (b.endsWith("/v1")) return `${b}/draw/nano-banana`
  return `${b}/v1/draw/nano-banana`
}

export function buildGrsaiResultUrl(baseUrl: string) {
  const b = normalizeGrsaiBaseUrl(baseUrl)
  if (b.endsWith("/v1/draw/result")) return b
  if (b.endsWith("/v1")) return `${b}/draw/result`
  return `${b}/v1/draw/result`
}

export function mapToGrsaiAspectRatio(width?: number, height?: number): GrsaiAspectRatio {
  if (!width || !height || width <= 0 || height <= 0) return "auto"
  if (width === height) return "1:1"

  const r = width / height
  const close = (target: number) => Math.abs(r - target) < 0.08

  if (close(16 / 9)) return "16:9"
  if (close(9 / 16)) return "9:16"
  if (close(4 / 3)) return "4:3"
  if (close(3 / 4)) return "3:4"
  if (close(3 / 2)) return "3:2"
  if (close(2 / 3)) return "2:3"
  if (close(5 / 4)) return "5:4"
  if (close(4 / 5)) return "4:5"
  if (close(21 / 9)) return "21:9"
  return "auto"
}

export function mapToGrsaiImageSize(width?: number, height?: number): GrsaiImageSize {
  if (!width || !height || width <= 0 || height <= 0) return "1K"
  const maxSide = Math.max(width, height)
  if (maxSide <= 1024) return "1K"
  if (maxSide <= 2048) return "2K"
  return "4K"
}

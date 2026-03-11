
import assert from "node:assert/strict"
import { buildOpenAIRequestBody } from "../lib/openai-utils"

function run(name: string, fn: () => void) {
  try {
    fn()
    process.stdout.write(`PASS ${name}\n`)
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e)
    process.stderr.write(`FAIL ${name}: ${message}\n`)
    process.exitCode = 1
  }
}

run("DALL-E 3 应使用标准尺寸且不含 width/height", () => {
  const { requestBody, finalSize } = buildOpenAIRequestBody("test prompt", "dall-e-3", 1024, 1024)
  assert.equal(finalSize, "1024x1024")
  assert.equal(requestBody.size, "1024x1024")
  assert.equal(requestBody.quality, "standard")
  assert.equal(requestBody.width, undefined, "DALL-E 3 不应包含 width")
  assert.equal(requestBody.height, undefined, "DALL-E 3 不应包含 height")
})

run("非 DALL-E 3 传递 width/height 应自动转换为 size", () => {
  const { requestBody, finalSize } = buildOpenAIRequestBody("test prompt", "stable-diffusion", 512, 512)
  assert.equal(finalSize, "512x512")
  assert.equal(requestBody.size, "512x512")
  assert.equal(requestBody.width, undefined, "不应包含 width")
  assert.equal(requestBody.height, undefined, "不应包含 height")
})

run("非 DALL-E 3 仅传递 size 应通过", () => {
  const { requestBody } = buildOpenAIRequestBody("test prompt", "stable-diffusion", undefined, undefined, undefined, "512x512")
  assert.equal(requestBody.size, "512x512")
  assert.equal(requestBody.width, undefined)
  assert.equal(requestBody.height, undefined)
})

run("非 DALL-E 3 应包含 negative_prompt", () => {
  const { requestBody } = buildOpenAIRequestBody("test prompt", "stable-diffusion", undefined, undefined, "bad quality", "512x512")
  assert.equal(requestBody.negative_prompt, "bad quality")
})

run("DALL-E 3 宽图尺寸调整", () => {
    const { finalWidth, finalHeight, finalSize } = buildOpenAIRequestBody("test", "dall-e-3", 1920, 1080)
    assert.equal(finalWidth, 1792)
    assert.equal(finalHeight, 1024)
    assert.equal(finalSize, "1792x1024")
})

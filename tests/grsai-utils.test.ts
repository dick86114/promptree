import assert from "node:assert/strict"
import {
  buildGrsaiDrawUrl,
  buildGrsaiResultUrl,
  getGrsaiSupportedModels,
  mapToGrsaiAspectRatio,
  mapToGrsaiImageSize,
  normalizeGrsaiBaseUrl,
} from "../lib/grsai"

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

run("normalizeGrsaiBaseUrl 应移除尾部斜杠", () => {
  assert.equal(normalizeGrsaiBaseUrl("https://grsai.dakka.com.cn/"), "https://grsai.dakka.com.cn")
})

run("normalizeGrsaiBaseUrl 应剥离 draw 具体接口", () => {
  assert.equal(
    normalizeGrsaiBaseUrl("https://grsai.dakka.com.cn/v1/draw/nano-banana"),
    "https://grsai.dakka.com.cn"
  )
})

run("buildGrsaiDrawUrl 兼容 host", () => {
  assert.equal(
    buildGrsaiDrawUrl("https://grsai.dakka.com.cn"),
    "https://grsai.dakka.com.cn/v1/draw/nano-banana"
  )
})

run("buildGrsaiDrawUrl 兼容 /v1", () => {
  assert.equal(
    buildGrsaiDrawUrl("https://grsai.dakka.com.cn/v1"),
    "https://grsai.dakka.com.cn/v1/draw/nano-banana"
  )
})

run("buildGrsaiResultUrl 兼容 host", () => {
  assert.equal(
    buildGrsaiResultUrl("https://grsai.dakka.com.cn"),
    "https://grsai.dakka.com.cn/v1/draw/result"
  )
})

run("buildGrsaiResultUrl 兼容 draw 具体接口输入", () => {
  assert.equal(
    buildGrsaiResultUrl("https://grsai.dakka.com.cn/v1/draw/nano-banana"),
    "https://grsai.dakka.com.cn/v1/draw/result"
  )
})

run("mapToGrsaiAspectRatio 识别 1:1", () => {
  assert.equal(mapToGrsaiAspectRatio(1024, 1024), "1:1")
})

run("mapToGrsaiAspectRatio 识别 16:9", () => {
  assert.equal(mapToGrsaiAspectRatio(1792, 1024), "16:9")
})

run("mapToGrsaiImageSize 识别 1K/2K/4K", () => {
  assert.equal(mapToGrsaiImageSize(1024, 1024), "1K")
  assert.equal(mapToGrsaiImageSize(2048, 1024), "2K")
  assert.equal(mapToGrsaiImageSize(4096, 2048), "4K")
})

run("getGrsaiSupportedModels 应包含 nano-banana-fast", () => {
  const models = getGrsaiSupportedModels()
  assert.ok(Array.isArray(models) && models.length > 0)
  assert.ok(models.includes("nano-banana-fast"))
})

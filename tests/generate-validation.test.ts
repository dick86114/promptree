import assert from "node:assert/strict"
import { getGenerateValidationError } from "../lib/generate-validation"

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

run("空提示词应返回错误", () => {
  const err = getGenerateValidationError({
    prompt: "",
    configId: "c1",
    model: "m1",
    versionId: "v1",
  })
  assert.equal(err, "请输入提示词")
})

run("空白提示词应返回错误", () => {
  const err = getGenerateValidationError({
    prompt: "   ",
    configId: "c1",
    model: "m1",
    versionId: "v1",
  })
  assert.equal(err, "请输入提示词")
})

run("缺少服务商应返回错误", () => {
  const err = getGenerateValidationError({
    prompt: "a",
    configId: "",
    model: "m1",
    versionId: "v1",
  })
  assert.equal(err, "请选择服务商")
})

run("缺少模型应返回错误", () => {
  const err = getGenerateValidationError({
    prompt: "a",
    configId: "c1",
    model: "",
    versionId: "v1",
  })
  assert.equal(err, "请选择模型")
})

run("参数齐全应通过", () => {
  const err = getGenerateValidationError({
    prompt: "a",
    configId: "c1",
    model: "m1",
    versionId: "v1",
  })
  assert.equal(err, null)
})

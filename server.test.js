import test from "node:test"
import assert from "node:assert/strict"
import { requestFor, snapshot, observe } from "./server.js"
import { createFalClient } from "@fal-ai/client"
test("installed Agent client", () =>
  assert.equal(typeof createFalClient().agent.stream, "function"))
test("prompt and reference", () => {
  assert.equal(requestFor({ prompt: " sky " }).input, "sky")
  const r = requestFor({
    prompt: "edit",
    image: "https://example.org/a.jpg",
    conversation: "c",
  })
  assert.equal(r.conversation, "c")
  assert.equal(r.input[0].content[1].type, "input_image")
  assert.throws(() => requestFor({ prompt: " " }))
  assert.throws(() => requestFor({ prompt: "x", image: "file:///a" }))
})
test("keep partial results and filter unsafe URLs", () => {
  const s = snapshot({
    fal: { phase: "finished" },
    error: {},
    final_artifacts: [],
    artifacts: [
      {
        files: [
          { url: "https://example.org/a", mime_type: "video/mp4" },
          { url: "javascript:x", mime_type: "image/png" },
        ],
      },
    ],
  })
  assert.equal(s.files.length, 1)
  assert.ok(s.error)
})
test("approval continues existing job", async () => {
  const responses = {
    answer: async (id, b) => {
      assert.equal(b.input_request_id, "p")
      return { fal: { phase: "running" } }
    },
    async *stream(id) {
      yield id
    },
  }
  const result = await Array.fromAsync(
    observe(
      { responses },
      {
        id: "r",
        request: "p",
        answer: { kind: "approval", decision: "approve" },
      },
    ),
  )
  assert.equal(result[1], "r")
})

import test from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import { createFalClient } from "@fal-ai/client"
import { app } from "./server.js"

// Use the installed SDK. Replace only the outbound network call.
async function start(t, transport) {
  const client =
    transport &&
    createFalClient({
      credentials: "offline:fixture",
      fetch: transport,
    })
  const server = app(client?.agent, 0)
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  t.after(() => server.close())
  const origin = "http://127.0.0.1:" + server.address().port
  return async (body, source = origin) => {
    const response = await fetch(origin + "/run", {
      method: "POST",
      headers: { Origin: source, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!response.ok) return response.status
    return (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))
  }
}

test("SDK round trip through /run with an approval and a final image", async (t) => {
  const calls = []
  const image = {
    url: "https://example.org/cup.png",
    mime_type: "image/png",
    role: "original",
  }
  const post = await start(t, async (url, options) => {
    calls.push(JSON.parse(options.body))
    const done = calls.length === 2
    return Response.json({
      id: "resp1",
      status: done ? "completed" : "in_progress",
      error: null,
      output: done
        ? [{ id: "art", type: "fal.artifact", kind: "media", files: [image] }]
        : [
            {
              id: "msg",
              type: "message",
              role: "assistant",
              content: [
                {
                  id: "plan",
                  type: "fal.block",
                  kind: "plan",
                  fallback_text: "One cup photo",
                },
              ],
            },
            {
              id: "approval",
              type: "fal.input_request",
              status: "pending",
              kind: "approval",
              prompt: "Proceed?",
              accepted_answers: ["approve", "reject"],
            },
          ],
      fal: {
        conversation_id: "chat1",
        phase: done ? "finished" : "waiting_for_input",
        sequence_number: calls.length,
        pending_input_ids: done ? [] : ["approval"],
        final_artifact_ids: done ? ["art"] : [],
      },
    })
  })
  const [plan] = await post({ prompt: "Make a cup photo" })
  assert.equal(plan.text, "One cup photo")
  assert.equal(plan.pending[0].prompt, "Proceed?")
  const [result] = await post({
    id: plan.id,
    request: plan.pending[0].id,
    answer: { kind: "approval", decision: "approve" },
    key: crypto.randomUUID(),
  })
  assert.equal(calls[0].input, "Make a cup photo")
  assert.equal(calls[1].input_request_id, "approval")
  assert.deepEqual(result.files, [image])
  assert.equal(result.conversation, "chat1")
})

test("reject unrelated origins and explain missing credentials", async (t) => {
  const post = await start(t)
  assert.equal(await post({}, "https://example.org"), 403)
  assert.match((await post({ prompt: "A cup" }))[0].error, /FAL_KEY/)
})

import { createServer } from "node:http"
import { readFileSync } from "node:fs"
import { createFalClient } from "@fal-ai/client"
import { pathToFileURL } from "node:url"

export function requestFor({ prompt, image, conversation }) {
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 4000)
    throw Error("prompt")
  let input = prompt.trim()
  if (image) {
    if (new URL(image).protocol !== "https:") throw Error("image")
    input = [
      {
        role: "user",
        content: [
          { type: "input_text", text: input },
          { type: "input_image", image_url: image },
        ],
      },
    ]
  }
  return {
    input,
    ...(conversation && { conversation }),
    fal: { on_ambiguity: "ask" },
  }
}

export function snapshot(r) {
  const artifacts = r.final_artifacts.length ? r.final_artifacts : r.artifacts
  const files = artifacts
    .flatMap((a) => a.files || [])
    .filter(
      (f) => /^https:\/\//i.test(f.url) && /^(image|video)\//.test(f.mime_type),
    )
  // Plans and export links may arrive as blocks outside output_text.
  const blocks = (r.output || [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content)
    .filter((part) => part.type === "fal.block")
    .map((part) => part.fallback_text)
  return {
    id: r.id,
    conversation: r.fal.conversation_id,
    phase: r.fal.phase,
    text: [r.output_text, ...blocks].filter(Boolean).join("\n\n"),
    files,
    pending: r.pending_inputs,
    error:
      r.error || ["failed", "incomplete", "cancelled"].includes(r.status)
        ? "Generation failed. Check your fal account and prompt."
        : undefined,
  }
}

export async function* observe(agent, b) {
  const options = { timeoutMs: 600000 }
  if (!b.id) {
    yield* agent.stream(requestFor(b), options)
    return
  }
  if (b.answer) {
    const r = await agent.responses.answer(
      b.id,
      { input_request_id: b.request, answer: b.answer },
      { idempotencyKey: b.key },
    )
    yield r
    if (["finished", "waiting_for_input"].includes(r.fal.phase)) return
  }
  yield* agent.responses.stream(b.id, options)
}

export function app(agent, port) {
  return createServer(async (req, res) => {
    const host = "127.0.0.1:" + (port || req.socket.localPort)
    res.setHeader("Cache-Control", "no-store")
    if (req.headers.host !== host) {
      res.writeHead(403).end()
      return
    }
    const type = new Map([
      ["/", "text/html"],
      ["/app.js", "text/javascript"],
      ["/walkthrough.js", "text/javascript"],
      ["/night.svg", "image/svg+xml"],
      ["/sunset.svg", "image/svg+xml"],
      ["/style.css", "text/css"],
    ]).get(req.url === "/?sample" ? "/" : req.url)
    if (type) {
      res.setHeader("Content-Type", type + "; charset=utf-8")
      res.end(
        readFileSync(
          req.url.startsWith("/?") || req.url === "/"
            ? "index.html"
            : req.url.slice(1),
        ),
      )
      return
    }
    if (
      req.url != "/run" ||
      req.method !== "POST" ||
      req.headers.origin !== "http://" + host ||
      req.headers["content-type"] !== "application/json"
    ) {
      res.writeHead(403).end()
      return
    }
    res.setHeader("Content-Type", "application/x-ndjson")
    const send = (data) => res.write(JSON.stringify(data) + "\n")
    try {
      let raw = ""
      req.setEncoding("utf8")
      for await (const part of req) {
        raw += part
        if (raw.length > 32000) throw Error("size")
      }
      if (!agent)
        send({
          error:
            "Set FAL_KEY in .env and restart the server to generate media.",
        })
      else
        for await (const response of observe(agent, JSON.parse(raw))) {
          if (res.destroyed) break
          send(snapshot(response))
        }
    } catch (e) {
      send({
        error:
          e.status === 402
            ? "Insufficient fal credit. Check billing before retrying."
            : [401, 403].includes(e.status)
              ? "fal denied access. Check your key, account permissions and balance before retrying."
              : "Could not finish. Check your connection, inputs and fal balance. A submitted job may still run.",
      })
    }
    res.end()
  })
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3100)
  app(
    process.env.FAL_KEY
      ? createFalClient({ credentials: process.env.FAL_KEY }).agent
      : null,
    port,
  ).listen(port, "127.0.0.1", () =>
    console.log("Open http://127.0.0.1:" + port),
  )
}

import { walkthrough } from "./walkthrough.js"
const sample = new URLSearchParams(location.search).has("sample")
async function* live(body) {
  const res = await fetch("/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw Error()
  let buffer = ""
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    const lines = (buffer + chunk).split("\n")
    buffer = lines.pop()
    for (const line of lines) yield JSON.parse(line)
  }
}
const $ = (id) => document.getElementById(id)
const idea = $("idea"),
  ref = $("reference"),
  thread = $("thread")
let conversation,
  busy = false,
  waiting = false
function add(parent, tag, text = "", attrs = {}) {
  const el = document.createElement(tag)
  el.textContent = text
  Object.assign(el, attrs)
  parent.append(el)
  return el
}
function lock() {
  for (const el of $("composer").elements) el.disabled = busy || waiting
  $("fresh").disabled = busy
  for (const el of thread.querySelectorAll("button")) el.disabled = busy
}
function ask(box, s, p) {
  const form = add(box, "form")
  add(form, "div", p.prompt)
  function reply(answer, label) {
    if (busy) return
    form.replaceWith(document.createTextNode(label))
    run({ id: s.id, request: p.id, answer, key: crypto.randomUUID() }, label)
  }
  if (p.kind === "approval") {
    for (const decision of p.accepted_answers)
      add(form, "button", decision, {
        type: "button",
        onclick: () => reply({ kind: "approval", decision }, decision),
      })
    return
  }
  const readers = p.questions.map((q) => {
    add(form, "p", q.text)
    const choices = q.options.map((o) => {
      const label = add(form, "label")
      const input = add(label, "input", "", {
        type: q.multiple ? "checkbox" : "radio",
        name: q.id,
        value: o.id,
      })
      label.append(" " + o.label + (o.description ? " · " + o.description : ""))
      return input
    })
    const other =
      q.allow_text &&
      add(form, "input", "", {
        type: "text",
        maxLength: 2000,
        placeholder: "Your answer",
        ariaLabel: q.text,
      })
    return () => {
      const text = other && other.value.trim()
      return {
        question_id: q.id,
        selected_option_ids: choices
          .filter((x) => x.checked)
          .map((x) => x.value),
        ...(text && { text }),
      }
    }
  })
  const warning = add(form, "div", "", { className: "error" })
  add(form, "button", "Continue")
  form.onsubmit = (e) => {
    e.preventDefault()
    const answers = readers.map((read) => read())
    if (answers.some((a) => !a.text && !a.selected_option_ids.length)) {
      warning.textContent = "Please answer each question."
      return
    }
    reply(
      { kind: "answers", answers },
      answers
        .map((a, i) =>
          [
            ...p.questions[i].options
              .filter((o) => a.selected_option_ids.includes(o.id))
              .map((o) => o.label),
            a.text,
          ]
            .filter(Boolean)
            .join(", "),
        )
        .join(" / "),
    )
  }
}
function display(box, s) {
  box.replaceChildren()
  add(box, "small", "✳ FRAME  /  " + s.phase.replaceAll("_", " ").toUpperCase())
  add(box, "div", s.text)
  for (const f of s.files) {
    const video = f.mime_type.startsWith("video/")
    add(box, video ? "video" : "img", "", {
      src: f.url,
      controls: true,
      alt: "Generated image",
      onerror(e) {
        e.target.hidden = true
        add(box, "p", "Preview unavailable. The link may have expired.")
      },
    })
    add(box, "a", "Open original ↗", {
      href: f.url,
      target: "_blank",
      rel: "noopener noreferrer",
    })
  }
  if (s.error) add(box, "p", s.error, { className: "error" })
  if (s.phase === "waiting_for_input" && s.pending.length)
    ask(box, s, s.pending[0])
  if (s.phase === "finished" && !s.error && !s.files.length && !s.text)
    add(box, "p", "No preview returned. Try asking for a single image.")
}
async function run(body, label) {
  busy = true
  waiting = false
  lock()
  if (label) add(thread, "div", label, { className: "user" })
  const box = add(
    thread,
    "article",
    sample ? "Opening example…" : "✳ Connecting to fal…",
  )
  window.scrollTo(0, document.body.scrollHeight)
  let last
  try {
    for await (const s of sample ? walkthrough(body) : live(body)) {
      if (!s.phase) throw new Error(s.error, { cause: "server" })
      conversation = s.conversation
      last = s
      display(box, s)
    }
    if (!["waiting_for_input", "finished"].includes(last?.phase)) throw Error()
    waiting = last.phase === "waiting_for_input"
  } catch (err) {
    if (!last) box.replaceChildren()
    add(
      box,
      "p",
      err.cause === "server"
        ? err.message
        : "Connection interrupted. The job may still run.",
      { className: "error" },
    )
    const id = last?.id || body.id
    if (id) {
      waiting = true
      add(box, "button", "Check existing job", {
        onclick: () => {
          box.remove()
          run({ id })
        },
      })
    } else {
      idea.value = body.prompt
      ref.value = body.image || ""
      ref.hidden = !ref.value
    }
  } finally {
    busy = false
    lock()
    window.scrollTo(0, document.body.scrollHeight)
  }
}
$("fresh").onclick = () => location.reload()
$("attach").onclick = () => {
  ref.hidden = !ref.hidden
  if (ref.hidden) ref.value = ""
  else ref.focus()
}
for (const btn of document.querySelectorAll("[data-prompt]"))
  btn.onclick = () => {
    idea.value = btn.dataset.prompt
    idea.focus()
  }
idea.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    $("composer").requestSubmit()
  }
}
$("composer").onsubmit = (e) => {
  e.preventDefault()
  if (busy || waiting || !idea.value.trim()) return
  const prompt = idea.value.trim(),
    image = ref.value
  $("intro").hidden = true
  add(thread, "div", prompt + (image ? "\n" + image : ""), {
    className: "user",
  })
  idea.readOnly = false
  idea.value = ref.value = ""
  ref.hidden = true
  run({ prompt, image, conversation })
}

if (sample) {
  $("sample").hidden = false
  $("intro").hidden = true
  $("attach").hidden = true
  idea.value = "Design a mountain poster for High Country."
  idea.readOnly = true
  idea.placeholder = "Try ‘make it warmer’ or ‘switch to night’"
  document.querySelector("center").textContent =
    "Scripted example · No AI calls or charges"
}

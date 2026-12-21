# Frame | A creative chat with fal Agent
## Version 1

- Start with a prompt or edit a sample brief. Optionally add a public HTTPS image URL.
- See live status and text, answer questions, and approve or reject requests when fal asks.
- Preview images and videos inline, open originals and refine the result in the same tab.

## Version 2, in priority order

1. Restore chats and unfinished jobs after reload so people can leave during long renders.
2. Upload local photos and videos so people can edit private drafts without hosting them first.
3. Show cost estimates and enforce spending limits so experiments stay within budget.
4. Save reusable briefs so a series of shots can share the same style.

## Run locally

Use Node.js 24 and npm. No build step or app login. Create a server key with the AGENT preset using the [fal quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart). You need fal access and credit. Requests can cost money, including follow-ups.

1. In the repository root run `npm ci`.
2. Copy `.env.example` to `.env` and set `FAL_KEY` there. Never commit or share this key.
3. Run `npm start`. Open [Frame](http://127.0.0.1:3100) in a current Chrome or Edge browser. Use this exact host. Optional `PORT` defaults to 3100.
4. Run `npm test` for offline checks.

## Live acceptance check

Ask “Generate one square product photo of a red ceramic cup on white.” Answer any prompts, check the actual image and open its original. Then ask “Keep the cup and change only the backdrop to pale blue.” Verify both images remain visible. Video costs can differ, so check prices before trying the film preset.

Only reference images you can share with fal. The app holds chat state in memory. Reload and New chat clear the local thread, without deleting provider data or cancelling jobs. Save originals promptly. If disconnected, use Check existing job when available. Check fal activity before resending to avoid duplicate charges.

## Implementation

The browser posts JSON to a loopback-only Node server. It streams newline-delimited snapshots back. Each update replaces one reply. A revision uses the conversation ID. A clarification uses the existing response and input request IDs. Only text, media links and interaction state cross back to the browser.

The alpha client is pinned in package-lock.json. See [input handling](https://fal.ai/docs/documentation/agent/sdk/inputs) and [media](https://fal.ai/docs/documentation/agent/sdk/media). This is a single-user local app. Add authentication, per-user authorization, quotas and rate limits before exposing a shared key online.

[Product write-up](Frame-Writeup.pdf)

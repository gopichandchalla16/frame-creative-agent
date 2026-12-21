// Scripted UI walkthrough. No network calls, user media or fal credentials.
export async function* walkthrough(body) {
  const state = {
    id: "sample",
    conversation: "sample",
    phase: "running",
    files: [],
    pending: [],
    text: "Opening the sample brief…",
  }
  yield state
  await new Promise((resolve) => setTimeout(resolve, 400))
  const finish = { ...state, phase: "finished" }
  if (body.answer?.decision === "reject") {
    yield { ...finish, text: "Cancelled. Start a new chat to try again." }
  } else if (body.request?.startsWith("approve-") || body.conversation) {
    const warm =
      body.request === "approve-warm" ||
      /warm|orange|sunset/i.test(body.prompt || "")
    const url = warm ? "/sunset.svg" : "/night.svg"
    yield {
      ...finish,
      text: "Sample poster. Try ‘make it warmer’ or ‘switch to night’.",
      files: [{ url, mime_type: "image/svg+xml" }],
    }
  } else if (body.answer) {
    const tone = body.answer.answers[0].selected_option_ids[0]
    yield {
      ...state,
      phase: "waiting_for_input",
      text: "One vertical poster in the " + tone + " palette.",
      pending: [
        {
          kind: "approval",
          id: "approve-" + tone,
          prompt: "Show this sample?",
          accepted_answers: ["approve", "reject"],
        },
      ],
    }
  } else {
    yield {
      ...state,
      phase: "waiting_for_input",
      text: "Let’s choose the light for the mountain poster.",
      pending: [
        {
          kind: "clarification",
          id: "tone",
          prompt: "Choose one direction.",
          questions: [
            {
              id: "palette",
              text: "Colour palette",
              options: [
                { id: "night", label: "Midnight blue" },
                { id: "warm", label: "Warm sunset" },
              ],
            },
          ],
        },
      ],
    }
  }
}

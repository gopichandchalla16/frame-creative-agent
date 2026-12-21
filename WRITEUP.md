# Frame | Product decisions by Gopichand Challa
## Version 1

- Start with a prompt or edit a sample brief. Optionally add a public HTTPS image URL.
- See live status and text, answer questions, and approve or reject requests when fal asks.
- Preview images and videos inline, open originals and refine the result in the same tab.

## Version 2, in priority order

1. Restore chats and unfinished jobs after reload so people can leave during long renders.
2. Upload local photos and videos so people can edit private drafts without hosting them first.
3. Show cost estimates and enforce spending limits so experiments stay within budget.
4. Save reusable briefs so a series of shots can share the same style.

## The first five minutes

Imagine a café owner preparing a launch post. They know the cup should look bright and the lighting should feel natural. Choosing a model is another decision before they can even see a draft. Frame gives them an editable product brief. They can change the subject, see the first shot and ask for a softer shadow without rewriting the original request.

## Where I spent the time

My first priority was the path from a sentence to a visible result. Next came the awkward moments in between. A silent wait looks like a broken app. Frame shows the state reported by fal and switches to a question or decision when needed. I left out percentage bars because the agent cannot reliably tell the user how much time remains.

I chose one active thread and public image references to keep the prototype small. That makes it easy to run locally, but a refresh loses the thread and someone with only a camera roll needs another way to share a photo. Those are the first two gaps I would address.

## What I learned

A creative chat has two different kinds of reply. “Use softer light” after a finished image starts a new turn. “Yes” during approval must resume the existing job. Keeping those paths separate matters because a second generation can cost money. I also learned to replace each streamed snapshot. Appending snapshots would repeat earlier text in the same bubble.

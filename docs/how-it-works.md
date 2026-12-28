# How it works

The path of a question, a handover, a review request and a set-up through the code. Why it is built this way is in
[decisions.md](decisions.md).

- **Next.js (App Router)** serves the owner dashboard, the customer chat and the API.
- **Supabase** provides Postgres, vector search (pgvector), sign-in and file storage.
- **OpenAI** creates embeddings and writes answers.
- **Resend** sends email. Without a key, emails go to the local test inbox.

How a question is answered (`src/lib/ai/`):

0. `chat/small-talk.ts` answers "hi", "how are you" and "are you a bot?" with a fixed reply. Nothing below runs.
1. `escalation/rules.ts` checks for money, complaints or a request for a person. If one
   matches, hand over. Nothing below runs.
2. `retrieval.ts` embeds the question and asks Postgres for the closest approved chunks.
   If nothing is close enough, stop and hand over. The chat model is never called.
3. `openai.ts` sends the chunks and question to the chat model and asks for JSON.
4. `answer-schema.ts` checks that JSON. Any problem means hand over to a person.

5. Before a question without an answer goes to the owner, `sort.ts` asks the model if it is small talk or has nothing
   to do with the business. If so, the customer gets a fixed reply. When in doubt, the owner gets the question.

A follow-up such as "and how long does that take?" is first rewritten as a complete question, using the
last few messages (`src/lib/language/follow-up.ts`). Steps 1 to 4 then work on that question.

A message that may not be English is first translated (`src/lib/language/`). Steps 1 to 4 then work
on the English version, and the checked answer is translated back into isiZulu.

How a handover works (`src/lib/escalation/`):

1. The question is saved to the owner's queue, then the customer is told the team will
   reply and is asked for a name, email and consent.
2. After the customer has their answer, `prepare.ts` drafts a suggested reply and emails
   the owner a link.
3. The owner approves, edits or rejects. `workflow.ts` emails the reply and adds it to
   the chat.
4. Every 15 minutes the database calls `/api/cron/escalations`. It expires questions
   older than 24 hours, and sends any owner email that was missed.

How a review request works (`src/lib/reviews/`):

1. The owner adds a customer and a job, and ticks a box if the customer agreed to be asked.
2. The owner marks the job complete. A database trigger creates the review request.
3. `workflow.ts` checks consent, opt-out, timing and limits, then sends the email.
4. Every hour from 08:05 to 18:05 the database calls `/api/cron/reviews`. It sends one
   reminder after 3 days, and any request that could not go out at first.

How a bot goes live (`src/lib/onboarding/`, `public/widget.js`):

1. The home page checklist is worked out from the owner's real data on every visit.
2. "Go live" needs at least one approved answer or document. Until then, only the owner
   can open the chat. Going offline closes it again, and the link and QR code stay the same.
3. The link and QR code open `/chat/[slug]`. The website code loads `widget.js`, which adds
   a button and, on the first tap, an iframe showing `/widget/[slug]`.

How set-up works (`src/lib/setup/`):

1. The owner adds a website, files, photos or text. `website.ts` reads up to 8 pages of the
   site, and the model types out what is on a photo.
2. `extract.ts` turns each text into facts, each with its exact words. Code drops any fact
   whose words are not in the text, and has skipped parts read once more.
3. Drafts and old files come first: "Should customers see this?" Then `organise.ts` asks the
   model which facts are about the same thing, and `compare.ts` decides whether they agree.
4. `questions.ts` asks about contradictions, and about what customers usually ask that no
   fact answers. One question per screen.
5. The owner checks everything on one page. `publish.ts` then writes one document per topic,
   such as "Prices", and only from that moment can customers get these answers.

The browser asks the server for one small step at a time (`workflow.ts`), so a long read fits in
Vercel's time limit and the owner can close the page and carry on later.

How the calendar works (`src/lib/calendar/`):

1. The normal week is part of the owner's information ("Opening hours"). The table
   `calendar_days` only holds days that differ: closed, fully booked or other hours.
2. `find-days.ts` works out which days a question is about ("tomorrow", "the 16th", "boxing
   day"), and `day-status.ts` looks up each day: the owner's change, then the public holiday
   rule, then the normal week. No AI is involved.
3. The model gets the result as one more source, called "Calendar", and only has to put it into words.
4. `check.ts` compares the reply with the calendar. If they disagree, the question goes to the owner.

How WhatsApp works (`src/lib/whatsapp/`, `src/app/api/whatsapp/`):

1. Meta calls our webhook. `signature.ts` checks that Meta really sent it, and `payload.ts` keeps
   only the parts we use.
2. The message goes into the table `whatsapp_inbox` first. Only then do we tell Meta "got it".
3. Three seconds later `receive.ts` claims everything that customer sent and joins it, because
   people often send one question in three messages.
4. `respond.ts` deals with greetings, thanks, photos and voice notes. Everything else goes through
   the same answering and handover rules as the website chat.
5. The owner's reply goes back to the same WhatsApp chat (`escalation/workflow.ts`).
6. The 15-minute job answers messages that were left behind when a server stopped.

Answers the owner types under "My info" count as approved at once (`src/lib/knowledge/`).

There are three ways to reach the database, in `src/lib/supabase/`:

| Client       | Used by                  | Row Level Security |
| ------------ | ------------------------ | ------------------ |
| `browser.ts` | Client components        | Applies            |
| `server.ts`  | Server code for an owner | Applies            |
| `admin.ts`   | Public chat, background  | **Bypassed**       |

The demo and evaluation (`demo/`, `eval/`, `scripts/`) run the app's own code directly in
Node. `scripts/load-typescript.mjs` makes that possible without another build tool.

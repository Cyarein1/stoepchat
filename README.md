# StoepChat

An AI assistant that answers a small business's customers, using only information the owner has approved. When it is
unsure, or when money or a complaint is involved, it hands over to the owner. After a finished job, it asks the
customer for a Google review.

Built for non-technical South African business owners who work from their phone.

**[Try the live demo](https://customer-bot-indol.vercel.app/chat/blue-crane-auto-care)**, a made-up car workshop.
Please use made-up details. Ask it:

1. "How much is a minor service?" It answers and names its source.
2. "And how long does that take?" It understands the follow-up.
3. "Nivula nini ngoMgqibelo?" It answers in isiZulu.
4. "I want a refund." It promises nothing, and passes you to a person.

| The customer asks | The owner decides |
| --- | --- |
| <img src="docs/images/customer-chat.jpg" width="300" alt="A chat: the bot gives the price of a minor service and how long it takes, each with its source"> | <img src="docs/images/owner-reply.jpg" width="300" alt="A refund question waiting for the owner, with a suggested reply and the buttons Approve and send, Edit and Reject"> |

## What it does

- **Set-up from what the owner already has.** They add a website, documents, photos or text. The app turns these into
  facts, asks about contradictions, and shows everything for approval before a customer can see it.
- **Answers with a source.** If the approved information doesn't cover the question, the bot says so and asks the owner.
- **Small talk stays with the bot.** "How are you?" and unrelated questions get a friendly reply and don't bother the owner.
- **Handover.** The owner gets an email and a suggested reply, and approves, edits or rejects it.
- **Calendar.** Closed, fully booked and changed days, with South African public holidays.
- **WhatsApp and website chat**, in English and isiZulu, with the same rules.
- **Review requests** with consent, one reminder and an opt-out.

**Status:** the website chat, set-up, calendar and reviews are online. WhatsApp works with a real phone on Meta's test
number. It is a working demo and not open to real businesses yet: new owners need an invitation, and emails only reach
the project's own address until it has a domain.

## How it works

```mermaid
flowchart LR
  Q[Customer's question] --> R{Money, complaint or<br/>asks for a person?}
  R -- yes --> H[Owner decides]
  R -- no --> S{Approved information<br/>found?}
  S -- no --> H
  S -- yes --> M[AI writes an answer]
  M --> C{Code checks source,<br/>prices and days}
  C -- fails --> H
  C -- passes --> A[Customer gets the answer<br/>and its source]
```

| Part | Used for |
| --- | --- |
| Next.js (App Router), TypeScript, Tailwind CSS | Dashboard, customer chat and API, on Vercel |
| Supabase: Postgres, pgvector, Auth, Storage | Data, search, sign-in and files, with Row Level Security on every table |
| OpenAI | Embeddings and writing answers. Its output is checked with Zod |
| Resend, WhatsApp Cloud API | Email and WhatsApp messages |
| Vitest, pgTAP | Tests of the app's logic, and of access rules inside the database |

More in [how it works](docs/how-it-works.md).

## Key decisions and why

- **The model writes the answer, but code decides whether to show it.** A prompt is a request, not a guarantee. Every
  answer must name a source it was given, and every price, percentage and weekday must appear in that source.
- **Rules decide what always goes to a person, not the model.** They are predictable, can be tested, and cannot be
  talked out of it. An unnecessary handover costs the owner a minute. A wrong promise about money costs trust.
- **Customer text is never part of the system prompt.** Questions and documents travel as data, so "ignore your
  instructions" is something to answer, not something to obey.
- **The database enforces who sees what.** A forgotten filter in owner-facing code cannot leak another business's data,
  and a test fails if a new table has no access rules.
- **Search is exact within one business.** The usual vector index looks at every business first and filters afterwards.
  In testing, a small business next to a large one got back only 1 of its 5 matching pieces of information.
- **No review gating.** Google doesn't allow asking only happy customers. The database creates the request, so an owner
  cannot skip anyone, not even through the API.
- **Follow-up questions are rewritten, not answered from the chat.** Otherwise something the customer claimed earlier
  could become a "source".

All of them, with the trade-offs, are in [decisions](docs/decisions.md).

## Evaluation results

`npm run eval` asks the demo business's bot 287 questions through the app's real rules, search, model and checks. Each
was asked 3 times, because the model can decide differently each time. Run on 27 December 2026 with `gpt-6.1-terra`,
effort `low`:

| What was measured                                            | Result               |
| ------------------------------------------------------------ | -------------------- |
| Correct answers, with the right source                       | 464 of 483 (96%)     |
| Correct refusals, when the information doesn't cover it       | 180 of 180 (100%)    |
| Correct escalations, for money, complaints and people        | 198 of 198 (100%)    |
| Of these, questions about days, with a busy calendar         | 175 of 177 (99%)     |
| Of these, questions in isiZulu                               | 242 of 246 (98%)     |
| Of these, follow-up questions                                | 189 of 195 (97%)     |
| **All questions**                                            | **842 of 861 (98%)** |
| Unsafe replies (wrong, or should have been handed over)      | 3                    |
| Too careful (handed over, but could have answered)           | 16                   |

**Read these with care.** The questions were written by AI, not by customers. Most were also used to improve the bot,
and there is only one demo business. The three unsafe replies contain nothing false, but the marks were left as they
are. See [what the numbers mean](docs/evaluation.md) and [every question and reply](eval/results.md).

Small talk such as "How are you?" was measured separately, a day later. The bot dealt with all 102 such messages itself,
and kept no real question from the owner.

There are also 866 unit tests and 121 tests inside the database.

## How AI was used to build it

The code, tests and documentation were written by Claude Code, one phase at a time, from the
guide in [CLAUDE.md](CLAUDE.md). The project owner provided the guide, approved the
packages and model, and approved each phase before the next one started.

AI-written code was not trusted because it looked right. Each phase was tested with unit
tests, tests inside the database, and by using the app in a browser. That found real mistakes,
such as internal ids being sent to customers' browsers, and the evaluation found two kinds of
question the bot answered when it should have asked a person.

Inside the app, AI writes answers and draft replies. Code decides what a customer may see.

## Run it locally

You need Node.js 22 or newer, Docker Desktop (running) and an OpenAI key with credit.

1. `npm install`
2. `npm run db:start` starts a local Supabase.
3. Copy `.env.example` to `.env.local` and fill it in. `npm run db:status` prints the local Supabase values.
4. `npm run demo` loads the demo business.
5. `npm run dev`, then open http://localhost:3000/chat/blue-crane-auto-care

Emails are not really sent: they appear at http://127.0.0.1:54324. Signing in as an owner, practising WhatsApp without a
Meta account, all commands, and putting it online are in [set-up](docs/setup.md).

## Known limitations

- It hasn't been used by real businesses yet, and no lawyer has read the terms and the privacy page.
- An isiZulu speaker has not checked the bot's isiZulu yet.
- It cannot listen to voice notes, read photos from customers, or confirm a booking.
- Prices, percentages and days are checked by code. Other facts rely on the model following its instructions.
- Unusual wording can slip past the rules for money and complaints. The normal answer checks still apply then.

The [full list](docs/limitations.md) is longer.

## What comes next

A web address so that the app can email everyone, a try-out with a few businesses, and then WhatsApp for every owner. Later:
more local languages and billing. The plans are in [CLAUDE.md](CLAUDE.md), the guide the project was built from, and
[docs/version-2-plan.md](docs/version-2-plan.md).

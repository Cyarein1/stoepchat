# Decisions and why

Every choice that somebody could reasonably have made differently, with the reason. The most important ones are also
in the [README](../README.md).

**The model writes the answer, but code decides whether to show it.** A prompt is a
request, not a guarantee. So code checks that the reply has the right shape, names a
source, and only names sources it was given. Every price, percentage and day of the week must
also appear in those sources, or the answer is stopped. Days were added after a test: the owner
had given hours for Monday to Friday, and the bot said "Monday to Saturday".

**Customer text is never part of the system prompt.** The system prompt is fixed.
Questions and documents travel as JSON data in the user message, so "ignore your
instructions" arrives as something to answer, not something to obey.

**The model decides before it answers.** It fills in "what was asked, and is it covered?"
first, then whether a person is needed, and only then the answer. With the answer first, it
gave today's price when asked about last year's. Changing the order, together with clearer
examples in the prompt, raised correct refusals from 82% to 100% in our evaluation.

**The similarity threshold is 0.2, not the 0.75 first planned.** With
`text-embedding-3-small`, good matches scored only 0.29 to 0.58 in our first tests, so 0.75
would have refused all of them. No threshold separates good from bad either: on the demo
business, one covered question scored 0.17 and an uncovered one 0.49. So the threshold only
filters out clearly unrelated questions, and the checks above do the rest.

**Questions are stored together with their answers.** "Where are you?" is closer in
meaning to what customers type than a street address is, so search finds it more easily.

**Files go straight from the phone to storage.** Vercel limits request bodies to about
4.5 MB. Storage policies keep each owner to their own folder.

**Sign-in links work on any device.** The link carries a one-time token instead of
relying on a cookie, because phones often open email links in a different browser.

**Keyword rules decide what always goes to a person, not the model.** They are
predictable, can be tested, and cannot be talked out of it. They lean towards handing
over: an unnecessary handover costs the owner a minute, a wrong promise about money costs
trust.

**"I left my bag in the car" goes to a person.** The bot used to answer it in isiZulu with "we are not responsible
for items left inside". That is the business's own rule, with a source, so every check passed. But the customer
was asking for help, not for the rule. The owner gets no suggested reply either, because the bot cannot know if the
bag was found. "Can I leave my laptop in the car?" still gets the rule.

**A suggested reply must name its source too.** Without that rule the model wrote polite
filler ("let us know how we can help"), which a busy owner might send. No source now
means no suggestion.

**The status changes before the email is sent.** The change only succeeds if the question
is still open, so a double tap, or the expiry job running at the same moment, cannot send
two replies. If sending fails, the question goes back in the queue.

**A refused address is not tried again.** The 24-hour email is retried after a passing
problem, for one more day at most. If the email service refuses the address, the app stops
at once. The question stays in the owner's list as "Over 24 hours" either way.

**The database keeps the time, the app sends the email.** Vercel's free plan runs
scheduled jobs once a day, which is too rare for a 24-hour promise. Postgres can run them
every 15 minutes, and calls the app with a secret.

**Limits are counted in Postgres.** Serverless functions share no memory. Each visitor
gets 15 messages a minute and each business 300 an hour. Looking for new replies has its own limit, so
waiting does not use up a visitor's messages. IP addresses are stored only as
keyed hashes.

**Our emails cannot be used to pester strangers.** An address can be entered 5 times a
day, names cannot contain links, and the automatic "we will contact you" email leaves out
the question. Owners cannot change the address a customer left.

**The database enforces who sees what.** Row Level Security is on for every table,
so a forgotten filter in owner-facing code cannot leak another business's data.
A test fails if a new table is added without it.

**Rows cannot point across businesses.** Foreign keys use `(business_id, id)`
together, so a document chunk in one business can never belong to another's document.

**Privacy rules live in the schema too.** Postgres refuses a visitor's name or
email without consent, and refuses a second review request for the same job.

**Search is exact within one business, not approximate across all of them.** The
vector index searches every business at once and filters afterwards. In testing, a
small business next to a large one got back only 1 of its 5 matching chunks. So
`match_chunks` narrows to the business first, then compares all of its chunks.

**Server secrets cannot reach the browser by accident.** Files that read them import
`server-only`, which fails the build if a client component imports them.

**Database rules are tested with pgTAP, app logic with Vitest.** pgTAP ships with the
Supabase CLI and runs as real database roles, which mocks cannot do.

**No review gating, enforced by the database.** Google does not allow asking only happy
customers. So the app never asks how a job went, the owner has no "skip" button, and the
request is created by a trigger that owners cannot bypass, not even through the API.
Everyone gets the same email.

**An opt-out belongs to the customer.** Owners cannot reset it, change the email address,
or get around it by erasing the customer and adding them again. Consent and opt-out are read again before every
email, so opting out also stops a reminder.

**Opening an opt-out link changes nothing until a button is pressed.** Mail scanners open
every link in an email and would opt people out by accident. The "Unsubscribe" button in
Gmail and other mail apps works too, through a separate address that only accepts POST.

**Only Google links go into review emails.** Otherwise a fake business could use our
emails to send people to a scam. The link is checked when saved and again when sending,
and `google.com/url` links are refused because they forward to any website.

**A website chat belongs to one browser tab.** After a refresh the chat is still there, because the tab
remembers a secret token (`src/lib/chat/saved-chat.ts`). It uses `sessionStorage`, which is gone when the tab
closes, and not a cookie or `localStorage`: phones are often shared, and the next person must not find the
chat. It also stops working after a day, and "Start a new chat" clears it at once. The server gives back the
messages only, never the name or email address (`src/lib/chat/transcript.ts`).

**New owners need an invitation, and the database checks it too.** Every new business spends our OpenAI
credit, so a stranger must not be able to start one. The sign-in screen says the same to everybody, because
"no such account" would tell a visitor who uses the app. Even somebody who gets past the screens is stopped by
an access rule on the `businesses` table. The list of invitations is not readable by any owner.

**Owners agree to the terms before they use the app.** POPIA wants a written contract between a business and
whoever handles information for it. We save which version they agreed to, and the database itself sets the
time. When `TERMS_VERSION` in `src/lib/terms.ts` changes, every owner is asked again. Their bot goes on
answering in the meantime, because their customers did nothing wrong.

**Deleting an account goes files first, account last.** If a step fails, the owner can still sign in and try
again. The other way round, documents could stay behind that nobody can find. The database then deletes
everything that belongs to the business in one step.

**One email per kind of error, then six quiet hours.** When OpenAI is down, every question fails, and a
hundred emails help nobody. The email has the name and code of the error only. Messages can quote something
private, so those stay in the log. If the database is down too, the email is still sent.

**The chat asks for the owner's reply, instead of holding a line open.** While a question waits, an open chat
looks every 15 seconds, after 10 minutes once a minute, and after two hours not at all. It does not look while
the tab is hidden. A live connection would be faster, but would give visitors direct access to the database
service, and owners take minutes to reply. The email is always sent too, so nobody has to keep the page open.

**The website chat runs in an iframe on our own address.** The business's website cannot
read what customers type, and its styles cannot break the chat. Only `/widget/` pages may
be shown inside other websites. Everything else refuses, so a fake site cannot hide the
dashboard under its own buttons and trick an owner into clicking.

**The checklist is calculated, not stored.** There is no "step 3 done" flag that could
disagree with reality. If the owner deletes their only answer, that step opens again.

**Customers' browsers get four facts about a business:** name, phone, email and greeting.
Next.js sends a browser component everything it is given, even unused fields, so the full
record goes through `publicDetails` first. A test checks that no internal id gets through.

**Erasing a customer keeps a one-way code of their email address.** POPIA lets people ask
for their details to be deleted, but forgetting an opt-out would let the emails start
again. The code cannot be turned back into the address by reading it, and it is different
for every business. If the same address is added again, the database marks it as opted out.

**The AI finds what belongs together, code decides whether it agrees.** The AI is good at seeing
that "Gents cut" and "Men's haircut" are one thing, but can overlook a digit. So prices, hours
and phone numbers are compared in ordinary code. "R1 450" equals "R1,450.00", and R120 never
equals R140, whatever the AI says.

**A fact must quote its source.** If the quoted words are not in the text, the fact is dropped. If
a number in the fact differs from the quote, or is missing, the exact words are used instead.
The owner can open those words under every fact.

**Drafts are settled before anything is compared.** At first both happened together. A price that
was the same in the draft and in the real list was kept as "the draft's", and disappeared when the
owner left the draft out. Running the demo business through set-up showed it.

**The bot still has one way in.** Set-up has its own tables, which the bot never reads. Approved
facts become documents, so "only approved information of this business" is still one rule in one
database function.

**Changes wait for approval, also later.** Adding a flyer next month compares it with what the bot
already says. Customers keep getting the old price until the owner approves the new one.

**Reading a website cannot reach private addresses.** Our server opens an address that a stranger
typed, so someone could point it at internal machines. It only connects to public addresses, checks
the exact address it connects to, repeats that for every redirect, and has limits for time, size and
pages. Hidden text on a page is not trusted either: it is data, and the owner checks every fact.

**Code works out dates, the model only writes the sentence.** Language models are unreliable at
dates and do not know what day it is. So code decides whether a day is open, closed or full, and
code checks the reply afterwards. A customer who drives to a closed shop is a real cost.

**Public holidays are calculated, not downloaded.** The Public Holidays Act fixes the dates. Easter
is a formula, and a holiday on a Sunday moves to Monday. The app never assumes that a business is
closed: until the owner decides, the bot hands that question over.

**A calendar change needs no approval.** Approval protects against things the AI read wrongly. Here
the owner tapped the button.

**"Fully booked until Monday" skips days that are normally closed.** Otherwise a closed Sunday
would turn into a working day. A single day is always exactly what the owner chose.

**A date is stored as a date, without a time.** Otherwise a server in another time zone could move
it by one day. "Today" always means today in South Africa.

**WhatsApp messages are saved before they are answered.** Meta sends a message again when it gets no
quick answer, and a server can stop halfway. With an inbox, a repeat is recognised by its id, and a
message that was left behind is found again. The text is deleted from the inbox once it is answered.

**One set of rules for both channels.** WhatsApp only adds its own front door. What the bot may say,
and what goes to the owner, is decided by the same code, so the evaluation covers both.

**Follow-up questions are rewritten, not answered from the chat.** The easy way is to give the answering
model the whole conversation. But then an old answer, or something the customer claimed, could become a
source. So one step only turns "how long does that take?" into "How long does a minor service take?".
Everything after it works as if the customer had typed that, and the answering model never sees the chat.
Code drops a rewrite that has a price or weekday nobody mentioned, or that lost a number. The bot
then uses the customer's own words, as it did before.

**The chat is remembered for two hours, and six messages.** On WhatsApp one chat goes on for ever. "How
much is it?" a week later is about something new, and "tomorrow" from yesterday is the wrong day.

**The owner sees what a short message meant.** "When will I hear?" says little in a list of questions. Under
it stands "This means: When will I hear about my refund?".

**One warning when WhatsApp fails, not hundreds.** If the access token stops working, every reply fails. So the
owner gets one email per kind of problem, at most every 6 hours (`src/lib/whatsapp/warning.ts`). The kinds
count apart, so one customer who can't be reached does not hide that nobody can. The email names no customer
and repeats no message. It uses the counter that already limits the chat, so it needed no new table.

**isiZulu goes through English.** The rules, the search, the calendar and the checks are all made for
English. Copying each of them for a second language would mean two sets of safety rules to keep right.
So the message is translated, everything works in English, and only the finished answer is translated
back. English questions skip this, so they cost nothing extra.

**A translation is checked by code, not trusted.** Two older models turned "Nivala nini?" (when do you
close) into "when do you open". So code compares prices, times, weekdays, and open, closed, full and
"not" on both sides. A question that fails goes to the owner. An answer that fails is sent in English:
harder to read, but right. The code cannot check every word.

**isiZulu refunds and complaints have their own rules.** They look at the customer's own words before
any translation, so a bad translation cannot hide them. The English rules then check the translation too.

**The owner sees English next to isiZulu.** Both the question and the draft reply. Nobody should have to
approve something they cannot read.

**The model is a setting, chosen by measuring.** OpenAI switches off `gpt-4.1-mini` on 14 January 2027.
We ran the evaluation on four settings of three newer models. `gpt-6.1-terra` with a little thinking
time gave no unsafe replies and translated all our hard sentences correctly. It costs more: $1 instead of $0.40
for a million tokens in, and $5 instead of $1.60 out.

**WhatsApp's 24 hours are built in.** Meta only allows normal messages within 24 hours of the
customer's last one. The owner sees until when they can reply. If nobody has replied after 23 hours,
the customer is told and asked to write again, because that reopens the time. When they do, the
question goes back to the top of the owner's list.

**The owner only gets messages that matter.** At first, everything the bot had no answer to went to the owner,
also "How are you" and "Who won the rugby?". Now the model first sorts such a message: small talk, unrelated, or
for the team. It only picks a kind. The replies are fixed text, because without a source nothing can check them.
A lost customer costs more than a needless question, so when the model is unsure, or fails, the owner still gets
it. Money, complaints, lost items and "a person please" never get as far as this step.

**"Hi", "how are you" and "thanks" need no AI.** Fixed rules answer them at once. The whole message has to
match a short list, so "Hi, I want a refund" is still a refund question.

**A photo or voice note is never guessed around.** "How much for this?" with a photo cannot be
answered from the words alone, so the bot asks for a typed question. A complaint with a photo goes
to the owner.

**The customer's WhatsApp id is the key, not the phone number.** Since 2026 people can hide their
number, and Meta then only sends an id for this business.

**Owners cannot connect a number themselves yet.** Otherwise one could claim somebody else's number
and receive their customers. The database only lets server code do it, until Meta can confirm who
owns a number (phase 10).

**Social media pages are not read, because their rules forbid it.** Owners add screenshots.

**We keep facts, not files.** An uploaded file or photo is deleted once it is read. Photos are made
smaller in the browser first, which also removes hidden details such as where they were taken.

**Yellow means "this needs you".** In the dashboard, yellow is only used for things waiting for
the owner, and those come first on the home screen. Everything else is blue, ink or white. The
menu sits at the bottom on phones, where a thumb can reach it, and every owner screen is built
from the same few pieces in `src/components/page.tsx`.

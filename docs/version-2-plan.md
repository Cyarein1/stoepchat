# Version 2 plan (agreed 27 December 2026)

Goal: an owner gives us a website or a few files, checks what we understood, and their
assistant answers customers on WhatsApp and on the web.

Researched on 27 December 2026. Rules and prices change, so check them again before building.

## What stays the same

Answers come only from approved information. Money, complaints and promises go to the owner.
Owners only see their own data. Review requests go to everyone who agreed, never only to
happy customers.

## 1. Set-up that does the work

1. **Give us what you have.** Website address, documents, photos of a price list, screenshots
   of social profiles, or pasted text. "I don't have a website" is always there.
2. **We read and organise it** into facts: services, prices, hours, area, contact details,
   policies. Every fact keeps its source and the exact words it came from.
3. **We ask only what we must**, one question per screen:
   - Contradictions: "Your website says you close at 17:00. Your price list says 17:30."
   - Gaps that matter for this kind of business: "Do you take card payments?"
   - Unclear or old information: "This price list is from 2024. Is it still right?"
4. **You check it.** One page, grouped by topic, each fact editable, with its source.
5. **You test it** with questions chosen from your own facts, and fix wrong answers on the spot.
6. **Go live.**

Nothing is used in answers until the owner approves it. Hours, phone numbers and prices are
compared by code, not only by the AI. A question the assistant could not answer later becomes
a new question to the owner, so set-up never has to be perfect.

### Where information may come from

| Source | Allowed? | Plan |
| --- | --- | --- |
| Own website | Yes, with the owner's confirmation that it is theirs | First version |
| PDF, Word, text | Yes | Works today |
| Photos and screenshots | Yes, the owner's own | First version |
| Facebook, Instagram | Not by automatic reading. Possible when the owner logs in and Meta has approved our app | Later |
| TikTok | Not by automatic reading | Screenshots only |
| Google Maps listing | Names, addresses and reviews may not be copied and stored | Not planned |

Reading websites needs care: only public addresses, a page limit, a time limit, and page text
is treated as data, never as instructions.

## 2. Calendar

- Normal weekly hours, plus changes for one day: closed, different hours, fully booked, a note.
- One tap on the home page: "Fully booked today", "Closing early", "Closed today".
- South African public holidays are filled in, and the owner confirms them.
- The calendar beats every other source, and code reads it, so the AI cannot get a date wrong.
- The assistant says whether a day is open or full. It does not confirm bookings: the owner does.
- Not in this version: time slots, staff calendars, Google Calendar.

## 3. WhatsApp

**Allowed:** a business's assistant for its own customers. Meta forbids general-purpose AI
assistants, where the AI itself is the product. Two rules shape the design:

- There must be a clear way to reach a person. We already have this.
- WhatsApp data may not be used to train or improve AI models for others.

**Who we may message**

| Situation | What we may send |
| --- | --- |
| Within 24 hours of the customer's last message | Normal replies |
| After 24 hours | Only templates Meta has approved, and only if the customer agreed to be messaged |

So "they have chatted before" is not enough on its own to ask for a review. The plan: ask in the
chat, "May we message you here after your visit?", and save the yes. When the owner marks a job
done within 24 hours of the last message, the request can go as a normal message. Meta treats
general review requests as marketing templates.

**Meta's fees.** Replies: 1,000 a month free per number, then about US$0.0095 each in South
Africa. Marketing templates: about US$0.0379 each. Business owners add their own card with Meta.
The free amount is from Meta; the South African rates are from other sites.

**To connect other people's numbers** we must become a Meta "Tech Provider": business
verification, then an app review with two videos. This is mostly waiting, so start it early.

The order, checked on Meta's pages on 27 December 2026:

1. **Business verification.** Up to 14 working days. Meta wants the legal name, address, phone and an
   https website, exactly as on the official documents. If it cannot find the business it asks for one,
   such as a registration certificate, tax certificate or business bank statement. A utility bill only
   proves the address or phone. Meta does not say if a business that is not registered can pass.
2. **App review.** Only possible after step 1. About 24 hours on average. Needs an app icon, privacy
   policy, category, and a separate explanation and screen recording for each of two permissions:
   sending a message, and creating a template.
3. **Owners connect their own numbers.** Each adds their own card with Meta.

**Phase 10 is on hold.** Step 1 needs a registered business, and there is none yet.

**Hidden phone numbers.** Since 2026 customers can hide their number from a business. Meta then
sends an id that only works for that business. We use that id for every chat.

**Still unknown**

- Whether the bot counts as allowed when we offer it to many businesses. Meta bans AI as the "primary"
  product on WhatsApp and decides itself what that means (its terms, section 4.7).
- Whether we may send customers' WhatsApp messages to OpenAI. Meta only allows sharing them with a
  "Solution Provider" (section 4.1), and does not say if OpenAI is one. Until this is answered, test
  only with our own phones and made-up questions.
- Whether clinics can use it. Medical and healthcare products are on Meta's restricted list.
- Whether South African owners can keep using the WhatsApp Business app on the same number.
  Meta's page does not say, and other sites disagree. We must try it with a real number.
  If not, the assistant needs its own number.
- Whether Meta will offer its own assistant here. It launched one in India in May 2026. We
  should win on checked facts, the calendar, handover and reviews, not on "AI on WhatsApp".

## 4. Look and feel

Borrowed: show the product at work on the first screen (Goodcall), website-first set-up (IONOS,
Rosie), a test before going live (IONOS), clear "waiting for you" labels (Wati).

Missing from the ten products we looked at, as far as their public pages show: spotting
contradictions, showing where each fact came from, and handling closed or full days.

Changes: a stronger colour and typeface, a landing page that shows a real chat, a bottom menu
on phones (Home, Chats, Calendar, My info, More), and one question per screen in set-up.

## 5. Order of work

| Phase | What | Done when |
| --- | --- | --- |
| 6 | New look, menu and landing page | Every current screen uses it and works at 375px |
| 7 | Smart set-up | A new owner goes from website to tested assistant, and planted contradictions are caught |
| 8 | Calendar (online) | The assistant is right about open, closed and full days in the evaluation |
| 9 | WhatsApp, one number (done, tested with a real phone) | A real customer chat, handover and reply work on our own test number |
| 9b | isiZulu, moved forward because customers in the WhatsApp test used it (online; on 27 December 2026 the answers to a real phone were right, but Meta refused to deliver them because of the token. Fixed since, but isiZulu is not tried again on a phone yet) | Answers, safety rules and drafts work in isiZulu, and the evaluation covers it |
| 9c | Follow-up questions, moved forward while phase 10 is on hold (online, tested with a real phone) | "And how long does that take?" gets the right answer in all chats, and the evaluation covers it |
| 9d | Warning email when WhatsApp does not deliver a reply (online) | The owner gets one email, not one per reply, and it links to the chat |
| 9e | Your replies in the website chat, and the chat survives a refresh (online; on 27 December 2026 a real reply was saved in a website chat that was open) | A customer who keeps the page open sees the reply there, and nobody else can open their chat |
| 10 | WhatsApp for other owners, and review requests there | An owner connects a number without our help |
| 11 | Domain, email and launch. Online since 27 December 2026: invitations, terms, account deletion and error emails | Other businesses can sign up |

Meta's business verification should start during phase 6, because phase 10 waits for it.

## Sources

- https://www.facebook.com/business/help/159334372093366
- https://www.facebook.com/business/help/2058515294227817
- https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/app-review.md
- https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md
- https://whatsappbusiness.com/policy/
- https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform
- https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization.md
- https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-tech-providers.md
- https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users.md
- https://www.facebook.com/legal/automated_data_collection_terms
- https://developers.google.com/maps/documentation/places/web-service/policies
- https://www.tiktok.com/legal/page/row/terms-of-service/en
- https://about.fb.com/news/2026/05/introducing-business-ai-on-whatsapp-for-small-businesses/

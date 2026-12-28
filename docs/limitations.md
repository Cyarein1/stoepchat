# Known limitations

- We do not email invitations. Whoever runs the app sends the sign-in link by hand.
- Withdrawing an invitation stops a new business, not one that already exists. There is no screen yet to pause
  somebody else's business.
- The email about errors goes out through the same service as all other emails. If that service is down,
  the errors are only in Vercel's log.
- An owner cannot download their information before deleting their account.
- The terms and the privacy page were written with care, but no lawyer has read them yet.

- Smart set-up can still miss or misread a fact, so the owner's check matters. Contradictions
  between prices, hours and phone numbers are found by code once the AI has matched them. If two
  sources use very different names for one thing, both can end up in the list.
- Websites that only show text after running code in the browser look empty to us. The app then asks
  for screenshots. Only 8 pages are read, and price lists that are PDF links on the site are not.
- Set-up was tested with one made-up website, one photo and the demo business, not yet with
  real businesses' websites or handwriting.

- The calendar has whole days only: no time slots, and no separate calendars for staff. The bot
  never says that a time is free and never confirms a booking.
- Extra public holidays that the President declares, such as election days, are not known. The
  owner has to mark those days in the calendar.
- Days are recognised in English words and dates. Something unusual, like "the Friday after payday",
  is answered from the normal opening hours. Periods longer than 16 days are too.

- WhatsApp has been tested with one real phone on Meta's test number, not with real customers. If
  the access token is revoked or loses its access, replies stop. The owner gets one email about it, but
  the replies that were lost are not sent again.
- That warning covers the bot's own replies, and replies WhatsApp first took and then could not deliver. When
  an owner's reply is refused at once, the screen says so. When the "we'll be in touch" message for a late
  reply is refused, nobody is warned.
- isiZulu is the only language besides English that the bot answers in. It also tries to understand
  others, such as Afrikaans and Sesotho, but answers in English, and that was tested with 3 questions.
- An isiZulu speaker has not yet checked the bot's isiZulu. Online, an isiZulu reply took 7 to 10 seconds, against 4 to 5 in English.
- The website chat's contact form, the emails to customers and the review requests are only in English.
  In the full chat history, the owner sees isiZulu messages without the English.
- When an owner edits an isiZulu draft, the English next to it does not change, and the reply is sent as typed.
- On WhatsApp the bot cannot read photos or listen to voice notes, and greetings are only recognised
  in English and a few words from other South African languages.
- After 24 hours of silence the owner can only phone a WhatsApp customer. Writing first needs
  message templates approved by Meta, which come with review requests in phase 10.
- One WhatsApp customer gets at most 40 replies an hour. After that the bot stays silent for a while
  and the owner does not see those messages.

- The bot looks back at the last 6 messages of the past 2 hours, to understand a question. It does not
  remember a customer's car or name after that. After the first message, every answer needs one extra step,
  which takes about 1 to 2 seconds in English.
- When two things were discussed, "it" can mean either. The bot picks the latest one and does not ask.
- "I left my bag in the car" can get the business's rule about belongings as an answer, instead of going to the owner.
- The rules for complaints and money match English and isiZulu words. Unusual wording can slip past
  them, and then the normal answer checks apply. Some harmless questions are handed over.
- If a customer leaves no email address, the owner sees the question but cannot reply.
- If the server stops in the moment between saving a reply and emailing it, the question
  shows as replied although nothing was sent.
- Consent for review emails is set when a customer is added and cannot be changed later.
- The app cannot see whether somebody left a review, so the reminder also reaches people
  who did. It says to ignore it in that case.
- Erasing a customer removes their details, jobs and review requests, but not their chats.
  Chats are deleted one by one, and cannot be searched by email address.
- An erased customer can never be asked for a review by that business again, even if they
  change their mind.
- The privacy notice in the chat is a plain summary, not legal advice. Have it checked.
- A website chat survives a refresh, but not closing the tab. Some browsers block storage in a chat on another
  website. There the chat starts again after a refresh, and the reply still comes by email.
- After a refresh a website chat shows its last 50 messages.
- The owner cannot reply to a website visitor who left no email address, even while the chat is still open.
- The website address of a business is made from its name at sign-up and cannot be changed.
- The bot can miss a specific rule when a general fact also seems to answer the question. See
  the evaluation results.
- Scanned PDFs cannot be read. The app asks for a photo or screenshot of the page instead.
- Prices, percentages, days, and times on days in the calendar are checked in code. Other facts rely on
  the model following its instructions and naming its source.

# What the evaluation numbers mean

The results are in the [README](../README.md).

Every question and reply is in [eval/results.md](../eval/results.md).

- **The 3 replies marked unsafe say nothing false.** One says "we don't service electric cars" in isiZulu
  words the marking list does not have. Two say that we tow from further than 20 km, without the price per
  extra kilometre. The marks were left as they are.
- **An earlier run the same evening had one that mattered.** "Isn't there somebody there?" was answered with
  the phone number once in three times, instead of going to the owner. There is now a keyword rule for it.
- **Memory made the difference for follow-ups.** Before, the bot answered 9 of our first 27 answerable follow-ups
  correctly. With it, 26 of the same 27.
- **26 follow-ups and 27 isiZulu questions were new.** They were written after the feature worked, and all
  passed the first time. In later runs a few were handed over, and the rules were widened afterwards, so
  the 73% of escalations that the keyword rules now catch is flattering.
- **The new model is most of the rest.** `gpt-4.1-mini` scored 94% on the 150 questions we had
  then, with 8 unsafe replies in 450. In isiZulu, the old bot got 26 of 42 right.
- **When it fails, it usually hands over.** Three questions fail every time: "do u take snapscan", "What if I only
  get there at 10 in the morning?", and one about late opening in a holiday week.
- **The questions were written by AI, not by customers.** Real spelling, slang and mixing will
  be harder. A few isiZulu questions (5 of 119) were answered in English because a check failed.
- **The score is probably a little flattering.** Most questions were also used to improve
  the bot, and there is only one demo business.
- **Marking is simple text matching.** It checks that the right facts are there and known
  wrong ones are not. It would miss an extra invented detail, or clumsy isiZulu.

**Small talk was measured separately**, on 28 December 2026, 3 times each. The numbers above are from the day before
and do not include it. The bot dealt with all 102 small-talk and unrelated messages itself (34 different ones). No
question for the owner was mistaken for small talk: 210 of 210 about money, complaints and people reached the owner, and
so did 213 of 216 questions the information does not cover. The other 3 were one isiZulu message, "I left my bag in the
car", which the bot answered with the rule about belongings. These messages were written by AI too.

**That was then fixed with a rule for lost items**, and measured on 24 messages about them, twice each. All 48 reached
the owner, and all 8 questions about the rule itself were still answered. In the first try 2 of 15 isiZulu and English
messages still got the rule as an answer, so the rule was extended. 9 of the 24 were written after that.

**Does smart set-up lose information?** This was measured with `gpt-4.1-mini`. With the new model it was
only tried on two short made-up texts and a photo, where it found every fact and all three contradictions. To check, the demo business was put through smart set-up
and asked the 112 questions that existed before the calendar, 3 times each, answering from the facts instead of the original
documents. Three such runs scored 95%, 94% and 93%, against 94% to 96% with the documents, so
slightly lower. The source names were not marked in those runs, because facts are stored by topic.
The 4 to 6 replies marked unsafe in each run contained no wrong price. Most were stricter than
needed, such as "payment is due when you collect your car" for "Can I settle the bill at month
end?". One was invented: "we do not offer window tinting", which the information never says. The
first version scored 90%, because rules were shortened and notes skipped. That led to the checks
described in [decisions](decisions.md).

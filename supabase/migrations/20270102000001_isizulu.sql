-- Owners answer customers who write in isiZulu. Next to the question and the
-- draft they see the English, so that nobody approves what they cannot read.
-- Empty when the customer wrote in English.
--
-- Owners may read these like the rest of the row. Only server code writes them:
-- owners' update rights are listed per column in 20261227000003.
alter table public.escalations
  add column question_english text,
  add column suggested_reply_english text;

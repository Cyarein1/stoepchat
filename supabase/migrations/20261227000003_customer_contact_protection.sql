-- Emails go to the address saved on a conversation. Only the customer may set it
-- (through our server), so an owner cannot use the app to email strangers.
-- Owners can still read these rows, and delete them if a customer asks.
revoke insert, update on public.conversations, public.escalations from authenticated;
grant update (status) on public.conversations to authenticated;
grant update (status, final_reply, resolved_at) on public.escalations to authenticated;

-- History cannot be rewritten.
revoke update on public.messages from authenticated;

import { Badge } from "@/components/ui/badge";

/** Marks WhatsApp chats. Website chats need no label. */
export const ChannelBadge = ({ channel }: { channel: string }) =>
  channel === "whatsapp" ? <Badge variant="secondary">WhatsApp</Badge> : null;

import { Badge } from "@/components/ui/badge";

export function QuestionStatus({ status }: { status: string }) {
  switch (status) {
    case "pending": return <Badge variant="sun">Waiting for you</Badge>;
    case "expired": return <Badge variant="destructive">Late</Badge>;
    case "rejected": return <Badge variant="outline">Closed, no reply</Badge>;
    default: return <Badge variant="secondary">Replied</Badge>;
  }
}

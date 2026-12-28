/** What a customer's message means, or what our draft in their language says. */
export function InEnglish({ label = "In English", children }: { label?: string; children: string }) {
  return (
    <p className="text-sm break-words whitespace-pre-line text-muted-foreground">
      <span className="font-semibold">{label}:</span> {children}
    </p>
  );
}

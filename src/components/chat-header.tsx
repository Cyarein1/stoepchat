/** The business's own name, not ours: customers are talking to the business. */
export function ChatHeader({ name }: { name: string }) {
  return (
    <header className="sticky top-0 z-10 bg-primary px-4 py-3 text-primary-foreground">
      <div className="mx-auto w-full max-w-2xl">
        <h1 className="text-xl font-bold break-words">{name}</h1>
        <p className="text-sm">Automated assistant</p>
      </div>
    </header>
  );
}

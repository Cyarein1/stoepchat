/** Placeholder shown while a page's data loads, so the screen is never blank. */
export function PageLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-6 sm:px-8 sm:py-10">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-48 animate-pulse rounded-xl bg-secondary" />
      <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
      <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
    </div>
  );
}

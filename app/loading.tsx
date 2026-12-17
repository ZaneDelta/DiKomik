export default function Loading() {
  return (
    <div className="page-content pb-12 pt-8">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
        <div className="h-[120px] animate-pulse rounded-lg bg-white/5" />
        <div className="h-[120px] animate-pulse rounded-lg bg-white/5" />
      </div>

      <div className="mt-8 h-48 animate-pulse rounded-2xl bg-white/5" />

      <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }).map((_, idx) => (
          <div key={idx} className="space-y-2.5">
            <div className="aspect-[3/4] w-full animate-pulse rounded-lg bg-white/5" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-white/5" />
            <div className="h-8 w-full animate-pulse rounded bg-white/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

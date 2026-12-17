import { Skeleton } from "@/components/ui/States";

export default function Loading() {
  return (
    <div className="container-page grid gap-8 py-10 lg:grid-cols-[17.5rem_1fr]" role="status" aria-label="Searching for stays">
      <div className="hidden flex-col gap-4 lg:flex">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <div className="flex flex-col gap-5">
        <Skeleton className="h-10 w-1/2" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface md:grid-cols-[17rem_1fr]">
            <Skeleton className="aspect-[16/10] rounded-none md:aspect-auto md:h-56" />
            <div className="flex flex-col gap-3 p-6">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        ))}
        <p className="text-center text-ink-soft">Searching Casa Rerri and partner hotels…</p>
      </div>
    </div>
  );
}

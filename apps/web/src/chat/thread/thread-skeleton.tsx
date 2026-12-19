import { Skeleton } from '../../components/ui/feedback.js';

// The thread column before its code or its messages arrive: the same column width, an owner
// bubble and an app reply in outline, and a composer-height block docked at the bottom, so
// nothing moves when the real thread replaces it (CLS stays at zero).

export function ThreadSkeleton() {
  return (
    <div role="status" className="relative flex min-h-0 flex-1 flex-col">
      <span className="sr-only">Loading</span>
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="mx-auto flex w-full max-w-180 flex-col gap-6 px-4 pt-6 pb-8 md:px-6">
          <Skeleton className="h-10 w-3/5 self-end rounded-card" />
          <div className="flex flex-col gap-2">
            <Skeleton className="w-4/5" />
            <Skeleton className="w-3/5" />
            <Skeleton className="mt-2 h-32 rounded-card" />
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-180 px-4 pb-4 md:px-6 pb-safe">
        {/* The composer card: a 44 row inside 8 padding and a 1 border, then its caption line. */}
        <div className="flex flex-col gap-2">
          <Skeleton className="h-[62px] rounded-card" />
          <Skeleton className="mx-1 h-3 w-40" />
        </div>
      </div>
    </div>
  );
}

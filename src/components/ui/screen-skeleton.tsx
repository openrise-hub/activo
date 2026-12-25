function SkeletonBlock({ className }: { readonly className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-[var(--bg-subtle)] ${className}`}
    />
  );
}

function SkeletonHeader({
  withActions = true,
}: {
  readonly withActions?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-48" />
        <SkeletonBlock className="h-4 w-36" />
      </div>
      {withActions && (
        <div className="flex items-center gap-2">
          <SkeletonBlock className="h-10 w-28 rounded-lg" />
          <SkeletonBlock className="h-10 w-32 rounded-lg" />
        </div>
      )}
    </div>
  );
}

function SkeletonRowsCard({ rows = 5 }: { readonly rows?: number }) {
  return (
    <div className="activo-card overflow-hidden">
      <div className="border-b border-[var(--border-subtle)] px-4 py-3">
        <SkeletonBlock className="h-3.5 w-full max-w-md" />
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {Array.from({ length: rows }, (_, idx) => (
          <div
            key={idx}
            className="flex min-h-[44px] items-center justify-between gap-4 px-4 py-3"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <SkeletonBlock className="h-4 w-44 max-w-full" />
              <SkeletonBlock className="h-3 w-24" />
            </div>
            <SkeletonBlock className="h-4 w-16 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading dashboard"
      className="space-y-6"
    >
      <SkeletonHeader />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, idx) => (
          <div key={idx} className="activo-card space-y-2 p-4">
            <SkeletonBlock className="h-3.5 w-28" />
            <SkeletonBlock className="h-7 w-24" />
            <SkeletonBlock className="h-3 w-20" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="activo-card space-y-4 p-5">
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="h-36 w-full rounded-lg" />
        </div>
        <SkeletonRowsCard rows={3} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SkeletonRowsCard rows={3} />
        <SkeletonRowsCard rows={3} />
      </div>
    </div>
  );
}

export function TableScreenSkeleton({
  label = "Loading workspace",
}: {
  readonly label?: string;
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-5">
      <SkeletonHeader />
      <SkeletonBlock className="h-10 w-full max-w-md rounded-lg" />
      <SkeletonRowsCard rows={5} />
    </div>
  );
}

export function StockScreenSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading stock"
      className="space-y-6"
    >
      <SkeletonHeader />
      <SkeletonRowsCard rows={4} />
      <div className="space-y-3">
        <SkeletonBlock className="h-5 w-40" />
        <SkeletonRowsCard rows={4} />
      </div>
    </div>
  );
}

export function ClientsScreenSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading clients"
      className="space-y-5"
    >
      <SkeletonHeader />
      <div className="flex gap-2.5">
        <SkeletonBlock className="h-10 flex-1 rounded-lg" />
        <SkeletonBlock className="h-10 w-32 rounded-lg" />
      </div>
      <SkeletonRowsCard rows={5} />
    </div>
  );
}

export function SettingsScreenSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading settings"
      className="mx-auto max-w-3xl space-y-6"
    >
      <SkeletonHeader withActions={false} />
      <SkeletonBlock className="h-11 w-56 rounded-xl" />
      <div className="activo-card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonBlock className="h-10 w-full rounded-lg sm:col-span-2" />
          <SkeletonBlock className="h-10 w-full rounded-lg" />
          <SkeletonBlock className="h-10 w-full rounded-lg" />
          <SkeletonBlock className="h-10 w-full rounded-lg" />
          <SkeletonBlock className="h-10 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

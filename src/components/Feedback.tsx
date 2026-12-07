export function Spinner({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={`animate-spin text-forest-600 ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label="Chargement">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function FullLoader({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] w-full flex-col items-center justify-center gap-3">
      <Spinner size={34} />
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function CardsSkeleton({ n = 6 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="card p-3">
          <Skeleton className="mb-3 aspect-square w-full" />
          <Skeleton className="mb-2 h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-1">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon?: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-white/60 px-6 py-12 text-center">
      {icon && <div className="text-forest-400">{icon}</div>}
      <p className="font-display text-lg font-semibold">{title}</p>
      {hint && <p className="max-w-md text-sm text-muted">{hint}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-[#F6C6C2] bg-danger-soft px-5 py-4">
      <p className="font-semibold text-[#B42318]">Impossible de charger les données</p>
      <p className="mt-1 text-sm text-[#8C2B22]">{message}. Vérifiez votre connexion puis réessayez.</p>
      {onRetry && (
        <button className="btn btn-danger btn-sm mt-3" onClick={onRetry}>Réessayer</button>
      )}
    </div>
  );
}

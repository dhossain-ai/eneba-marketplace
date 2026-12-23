export function ProductSkeletons({ label }: { label: string }) {
  return <div className="skeleton-grid" role="status" aria-label={`Loading ${label}`}>
    {Array.from({ length: 6 }, (_, index) => <div className="skeleton-card product-skeleton" key={index} aria-hidden="true">
      <div className="skeleton-cover" /><div className="skeleton-content"><span /><span /><span /></div>
    </div>)}
  </div>;
}

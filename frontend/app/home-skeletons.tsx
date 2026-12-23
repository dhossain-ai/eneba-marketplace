export function ProductSkeletons({ label }: { label: string }) {
  return <div className="skeleton-grid" role="status" aria-label={`Loading ${label}`}>
    {Array.from({ length: 6 }, (_, index) => <div className="skeleton-card product-skeleton" key={index} aria-hidden="true">
      <div className="skeleton-cover" /><div className="skeleton-content"><span /><span /><span /></div>
    </div>)}
  </div>;
}

export function PromotionSkeleton() {
  return <div className="promotion-skeleton" role="status" aria-label="Loading promotions">
    <div className="promo-strip" aria-hidden="true"><div /><div /></div><div className="skeleton-controls" aria-hidden="true" />
  </div>;
}

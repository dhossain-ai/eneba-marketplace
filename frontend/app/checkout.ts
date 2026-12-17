type Line = { offer_id: string; quantity: number; price_cents: number };

export function purchaseAttempt(items: Line[], fail: boolean) {
  return {
    key: crypto.randomUUID(),
    body: {
      payment_method: "simulated",
      simulate_failure: fail,
      items: items.map(({ offer_id, quantity, price_cents }) => ({
        offer_id,
        quantity,
        accepted_unit_price_cents: price_cents,
      })),
    },
  };
}

export type Attempt = ReturnType<typeof purchaseAttempt>;

export function restoreAttempt(raw: string | null): Attempt | null {
  if (raw === null) return null;
  const saved: Attempt = JSON.parse(raw);
  if (!saved?.key || typeof saved.key !== "string" ||
      saved.body?.payment_method !== "simulated" ||
      typeof saved.body.simulate_failure !== "boolean" ||
      !Array.isArray(saved.body.items) || !saved.body.items.length ||
      !saved.body.items.every(item =>
        typeof item?.offer_id === "string" &&
        Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
        Number.isSafeInteger(item.accepted_unit_price_cents) && item.accepted_unit_price_cents > 0
      )) {
    throw Error("Invalid saved checkout");
  }
  return saved;
}

// Preview arithmetic only. Authoritative pricing, currency, tax and quotes belong to the backend.
export const minimumMarkupPercent = '10';
export const presetMarkups = ['10', '15', '20', '25'] as const;
export function markupBasisPoints(value: string) {
  if (!/^(?:0|[1-9]\d{0,3})(?:\.\d{1,2})?$/.test(value)) return;
  const [whole, fraction = ''] = value.split('.');
  const points = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  // Preview input safety bound (not a commercial-policy maximum).
  return points >= 1000 && points <= 100000 ? points : undefined;
}
export function transparentPrice(providerCents: number, markup: string) {
  const bps = markupBasisPoints(markup);
  if (
    bps === undefined ||
    !Number.isSafeInteger(providerCents) ||
    providerCents < 0 ||
    !Number.isSafeInteger(providerCents * bps)
  )
    return;
  // Round the fee up to a cent so rounding cannot undercut the minimum.
  const feeCents = Math.ceil((providerCents * bps) / 10000);
  const totalCents = providerCents + feeCents;
  if (!Number.isSafeInteger(totalCents)) return;
  return { providerCents, feeCents, totalCents };
}

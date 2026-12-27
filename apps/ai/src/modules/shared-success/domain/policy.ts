// Approved CR-06–08 / CL-11. Educational calculations only; never a payable ledger.
export const shareRate = 0.05;
export const yearWeights = [
  { label: 'Current year', weight: 1 },
  { label: 'Previous year', weight: 0.6 },
  { label: 'Two years earlier', weight: 0.3 },
] as const;
export const contributionCriteria = [
  { label: 'Scientific and engineering impact', percent: 40 },
  { label: 'Long-term ecosystem value', percent: 20 },
  { label: 'Quality and reproducibility', percent: 15 },
  { label: 'Maintenance and community support', percent: 15 },
  { label: 'Safety, security and reliability', percent: 10 },
] as const;
export const computeTargets = [
  { label: 'Contributor', hours: 5 },
  { label: 'Verified Contributor', hours: 20 },
  { label: 'Active Contributor', hours: 50 },
  { label: 'Neumae Researcher', hours: 200 },
  { label: 'Neumae Fellow', hours: 500 },
] as const;
export type ShareInputs = {
  eds: string;
  current: string;
  prior: string;
  earlier: string;
  cohort: string;
};
export const example: ShareInputs = {
  eds: '250000000',
  current: '1000',
  prior: '400',
  earlier: '200',
  cohort: '1300000',
};
type Success = { pool: number; weighted: number; ratio: number; payment: number };
export type ShareResult =
  | { ok: true; value: Success }
  | {
      ok: false;
      message: string;
      pool?: number;
      weighted?: number;
    };
export function calculateShare(values: ShareInputs): ShareResult {
  const raw = [values.eds, values.current, values.prior, values.earlier, values.cohort];
  const n = raw.map(Number);
  if (raw.some((v) => !v.trim()) || n.some((v) => !Number.isFinite(v) || v < 0 || v > 1e15)) {
    return {
      ok: false,
      message: 'Enter valid non-negative numbers in every field (maximum 1 quadrillion).',
    };
  }
  const [eds, current, prior, earlier, cohort] = n;
  const pool = eds * shareRate;
  const weighted =
    current * yearWeights[0].weight +
    prior * yearWeights[1].weight +
    earlier * yearWeights[2].weight;
  if (cohort === 0)
    return {
      ok: false,
      pool,
      weighted,
      message:
        'There are no eligible cohort points. Distribution treatment requires programme approval.',
    };
  if (cohort < weighted)
    return {
      ok: false,
      pool,
      weighted,
      message: 'The total eligible cohort points must include your weighted points.',
    };
  const ratio = weighted / cohort;
  return { ok: true, value: { pool, weighted, ratio, payment: pool * ratio } };
}

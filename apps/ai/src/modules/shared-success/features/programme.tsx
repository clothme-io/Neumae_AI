import Link from 'next/link';
import { ArrowUpRight, Cloud, Server, Users } from 'lucide-react';
import { contributionCriteria, computeTargets, yearWeights, shareRate } from '../domain/policy';
import { ShareCalculator } from './calculator';
export function SharedSuccessProgramme({ cloudUrl }: { cloudUrl: string }) {
  return (
    <div className="ai-shared-programme">
      <div className="ai-success-grid">
        <div className="ai-big-number">
          <strong>
            {shareRate * 100}
            <span>%</span>
          </strong>
          <h3>of annual Eligible Distributable Surplus</h3>
          <p>
            Our approved policy allocates 5% of positive annual Eligible Distributable Surplus (EDS)
            of the consolidated Neumae commercial group to eligible independent contributors.
          </p>
          <a className="ai-text-link" href={cloudUrl}>
            Explore Neumae Cloud <ArrowUpRight size={15} aria-hidden />
          </a>
        </div>
        <div className="ai-success-process">
          <div>
            <Cloud />
            <section>
              <h3>Commercial infrastructure</h3>
              <p>
                Neumae Cloud is intended to sustain the ecosystem through computing, training,
                inference and deployment services.
              </p>
            </section>
          </div>
          <div>
            <Server />
            <section>
              <h3>Sustainable operations</h3>
              <p>
                Assess available cash and reviewed financial records after costs, taxes,
                obligations, existing compensation, essential capital expenditure, reserves and
                approved reinvestment.
              </p>
            </section>
          </div>
          <div>
            <Users />
            <section>
              <h3>Share the eligible pool</h3>
              <p>
                Allocate 5% of positive approved EDS using independently assessed, eligible weighted
                contribution points.
              </p>
            </section>
          </div>
        </div>
      </div>
      <div className="ai-policy-note">
        <strong>Not a share of gross revenue.</strong> Foundation donations and restricted grants
        are separate. The approved policy provides for 6–18 months of essential operating reserves
        by stage, approved reinvestment and no discretionary dividend bypass. No positive EDS means
        no positive contributor pool.
      </div>
      <div className="ai-success-grid ai-weights">
        <div>
          <h3>Recognition across three years.</h3>
          <p>
            Accepted, verified contributions earn points. Older contributions retain historical
            attribution but do not receive ordinary rolling eligibility.
          </p>
        </div>
        <div>
          {yearWeights.map((y) => (
            <div className="ai-weight" key={y.label}>
              <div>
                <span>{y.label}</span>
                <strong>{y.weight * 100}%</strong>
              </div>
              <meter min={0} max={1} value={y.weight} aria-label={y.label} />
            </div>
          ))}
        </div>
      </div>
      <ShareCalculator />
      <div className="ai-disclosures">
        <details>
          <summary>How contribution points are assessed</summary>
          <p>
            Verified assessments reflect the approved criteria below. The operational scoring scale
            and eligibility cutoffs still require implementation approval.
          </p>
          <dl>
            {contributionCriteria.map((c) => (
              <div key={c.label}>
                <dt>{c.label}</dt>
                <dd>{c.percent}%</dd>
              </div>
            ))}
          </dl>
          <p>
            Points are not equity, cryptocurrency or transferable financial assets. Funded bounties,
            grants, fellowships and contractual compensation are separate from annual Shared
            Success.
          </p>
        </details>
        <details>
          <summary>How annual EDS and awards are approved</summary>
          <p>
            Independent financial and governance review determines available cash, costs, taxes,
            obligations, reserves and reinvestment without double-counting. Annual transparency
            reports will describe the approved pool and methodology. Technical assessment,
            eligibility, financial approval and payment are separate; appeals and conflicts of
            interest must be addressed. No real award, payout or financial transaction is made by
            this application.
          </p>
        </details>
      </div>
      <Link className="ai-text-link" href="/workspace/rewards">
        Explore the rewards workspace <ArrowUpRight size={15} aria-hidden />
      </Link>
    </div>
  );
}
export function ComputeTargets() {
  return (
    <div className="ai-compute-targets">
      <h3>Shared research compute</h3>
      <p>
        Hosted isolated research workspaces, with access dependent on approved allocations and
        available capacity.
      </p>
      <dl>
        {computeTargets.map((t) => (
          <div key={t.label}>
            <dt>{t.label}</dt>
            <dd>{t.hours} h/mo</dd>
          </div>
        ))}
      </dl>
      <p className="ai-small">
        Illustrative planning targets, not guaranteed allocations. Hardware-normalized credits and
        budgets will be managed by the compute service. Core Maintainer is a separate designation.
      </p>
    </div>
  );
}

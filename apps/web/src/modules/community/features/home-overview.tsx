import Link from 'next/link';
import { brand } from '@neumae/brand';
import { buttonClass } from '@neumae/ui';
import { ContributionAction } from './actions';
import { publicHomeHref } from '../domain/project';

/** Introduce the initiative itself. Project details belong to the separate public tabs. */
export function HomeOverview() {
  return (
    <article className="community-overview" aria-label={`About ${brand.name}`}>
      <section className="overview-introduction" aria-labelledby="overview-about">
        <h2 id="overview-about">What is {brand.name}?</h2>
        <div className="overview-intro-copy">
          <p className="overview-statement">
            {brand.name} is a global, community-led project to develop free, open-source frontier
            artificial intelligence.
          </p>
          <p>
            We believe the future of intelligence should be shaped not by a few, but by the
            collective ingenuity of humanity. By bringing together researchers, engineers, subject
            experts and institutions, we aim to make advanced intelligence a shared resource that
            people everywhere can help build, understand and use.
          </p>
          <Link href="/project/standards" className="overview-text-link">
            Read the project principles
          </Link>
        </div>
      </section>

      <section className="overview-story" aria-labelledby="overview-community">
        <div className="overview-story-copy">
          <h2 id="overview-community">Developed by the community, not just for the community.</h2>
          <p>
            Intelligence is more than software. It needs research, engineering, language, culture,
            scientific knowledge and real-world experience. Everyone has something different to
            bring to its development.
          </p>
        </div>
        <div className="overview-story-detail">
          <h3>Research and development in the open</h3>
          <p>
            Contributors can propose ideas, collaborate on experiments, curate authorized data and
            independently review results. Accepted improvements become part of a shared body of
            work, so the next contributor can build on what came before.
          </p>
          <h3>Recognition for meaningful contributions</h3>
          <p>
            Our contributor programme is designed to recognize verified work, support research with
            budgeted compute and reward eligible contributions when funding is available.
          </p>
          <div className="overview-links">
            <Link href="/project/contribute" className="overview-text-link">
              How to contribute
            </Link>
          </div>
        </div>
      </section>

      <section className="overview-story" aria-labelledby="overview-proposals">
        <div className="overview-story-copy">
          <h2 id="overview-proposals">Intelligence evolves through proposals.</h2>
          <p>
            ECMAScript, the standard behind JavaScript, evolves through the TC39 proposal process.
            New ideas are refined through discussion, specification, testing and implementation
            before becoming part of the standard.
          </p>
          <a href="https://tc39.es/process-document/" className="overview-text-link">
            Explore the ECMAScript proposal process
          </a>
        </div>
        <div className="overview-story-detail">
          <h3>{brand.name} Improvement Proposals (NIPs)</h3>
          <p>
            Inspired by that approach, NIPs give contributors a structured way to suggest changes to
            model architecture, training methods, evaluation and intelligence standards.
          </p>
          <p>
            Proposals move through technical triage, community discussion, experimentation and
            independent scientific validation. Successful proposals can receive a technical
            recommendation for further consideration. Integration and model release require separate
            approvals.
          </p>
          <div className="overview-links">
            <Link href={publicHomeHref('improvements')} className="overview-text-link">
              Explore improvement proposals
            </Link>
          </div>
        </div>
      </section>

      <section className="overview-story" aria-labelledby="overview-access">
        <div className="overview-story-copy">
          <h2 id="overview-access">Intelligence everyone can build on.</h2>
          <p>
            Our vision is not a single application, but a common intelligence ecosystem that can be
            adapted to the needs of individuals, developers and institutions.
          </p>
        </div>
        <dl className="overview-audiences">
          <div>
            <dt>For individuals</dt>
            <dd>Personal intelligence that you can control, learn from and take with you.</dd>
          </div>
          <div>
            <dt>For developers</dt>
            <dd>Open standards and adaptable models for building new applications and services.</dd>
          </div>
          <div>
            <dt>For institutions</dt>
            <dd>
              Private, governed intelligence that can learn from their own authorized knowledge.
            </dd>
          </div>
        </dl>
      </section>

      <section className="overview-invitation" aria-labelledby="overview-join">
        <div>
          <h2 id="overview-join">Help shape the future of intelligence.</h2>
          <p>
            Whether you write code, conduct research or bring knowledge from another field, there is
            a place for you in the project.
          </p>
        </div>
        <div className="overview-actions">
          <ContributionAction />
          <Link href="/project/contributors" className={buttonClass('secondary')}>
            Explore the community
          </Link>
        </div>
      </section>
    </article>
  );
}

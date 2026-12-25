import Link from 'next/link';
import { ClipboardCheck, FlaskConical, GitMerge, GitPullRequest } from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { buttonClass } from '@neumae/ui';
import { flagship, milestones, workstreams } from '../domain/project';
import { ContributionAction } from './actions';
import { ProjectSymbol, workstreamIcons } from './shared';

const improvementStages = [
  {
    title: 'Propose',
    description: 'Describe a change and the evidence it needs.',
    Icon: GitPullRequest,
  },
  {
    title: 'Experiment',
    description: 'Test and document the results.',
    Icon: FlaskConical,
  },
  {
    title: 'Review',
    description: 'Independently examine the evidence.',
    Icon: ClipboardCheck,
  },
  {
    title: 'Integrate',
    description: 'Merge accepted changes under release controls.',
    Icon: GitMerge,
  },
] as const;

/** Public, editorial introduction. Detailed project records live in their dedicated tabs. */
export function HomeOverview() {
  return (
    <article className="community-overview" aria-label="About the intelligence project">
      <section className="overview-section overview-model" aria-labelledby="overview-aurora">
        <div className="overview-heading">
          <ProjectSymbol />
          <h2 id="overview-aurora">{flagship.name}</h2>
          <p className="overview-lead">A frontier language model we can build together.</p>
          <p>
            {flagship.name} is {brand.name}’s first planned language model. We will begin with a
            reproducible baseline and improve it through contributions to its architecture, training
            data, evaluation and research.
          </p>
          <div className="overview-actions">
            <Link href="/project" className={buttonClass('primary')}>
              View project
            </Link>
            <Link href="/project/roadmap" className={buttonClass('secondary')}>
              Development roadmap
            </Link>
          </div>
          <p className="overview-status">Not yet released · {flagship.licensing}</p>
        </div>
        <div className="overview-baseline">
          <h3>{flagship.milestone}</h3>
          <ol className="overview-milestones">
            {milestones.map((step) => (
              <li key={step.id}>
                <strong>{step.name}</strong>
                <span>{step.description}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="overview-section" aria-labelledby="overview-workstreams">
        <div className="overview-heading">
          <h2 id="overview-workstreams">One model, many kinds of expertise.</h2>
          <p>
            You do not have to be an AI engineer to help advance intelligence. Researchers, software
            engineers, domain specialists and evaluators can contribute in different ways toward a
            shared model.
          </p>
        </div>
        <ul className="overview-workstreams">
          {workstreams.map((workstream) => {
            const Icon = workstreamIcons[workstream.id];
            return (
              <li key={workstream.id}>
                <Link href={`/project/working-groups#${workstream.id}`}>
                  <span className="overview-workstream-icon">
                    <Icon size={24} aria-hidden="true" />
                  </span>
                  <h3>{workstream.name}</h3>
                  <p>{workstream.description}</p>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="overview-heading">
          <p>
            {productName('labs')} is being designed for browser-based collaboration, experimentation
            and dataset contribution, including contributors who focus entirely on knowledge and
            data.
          </p>
          <Link href="/project/contribute" className={buttonClass('secondary')}>
            Explore ways to contribute
          </Link>
        </div>
      </section>

      <section className="overview-section" aria-labelledby="overview-improvements">
        <div className="overview-heading">
          <h2 id="overview-improvements">Improve intelligence through open development.</h2>
          <p>
            A proposed improvement should be discussable, testable and reproducible. The project
            uses a governed proposal process so that accepted work can build on the discoveries of
            others.
          </p>
        </div>
        <ol className="overview-improvement-stages">
          {improvementStages.map(({ title, description, Icon }) => (
            <li key={title}>
              <Icon size={23} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
        <div className="overview-heading">
          <p>
            Independent scientific review, evaluation and release authorization protect the
            integrity of the shared model. Public records will follow approved disclosure rules.
          </p>
          <div className="overview-actions">
            <Link href="/project/improvements" className={buttonClass('secondary')}>
              Improvement proposals
            </Link>
            <Link href="/project/standards" className={buttonClass('secondary')}>
              Project standards
            </Link>
          </div>
        </div>
      </section>

      <section className="overview-section overview-join" aria-labelledby="overview-community">
        <div className="overview-heading">
          <h2 id="overview-community">Build it together. Share in its success.</h2>
          <p>
            Meaningful contributions should be recognized. The approved contributor programme
            provides for attribution, graduated compute access, funded rewards and a share of
            eligible distributable surplus when the programme becomes operational.
          </p>
          <div className="overview-actions">
            <ContributionAction />
            <Link href="/project/contributors" className={buttonClass('secondary')}>
              Meet the contributors
            </Link>
          </div>
        </div>
      </section>
    </article>
  );
}

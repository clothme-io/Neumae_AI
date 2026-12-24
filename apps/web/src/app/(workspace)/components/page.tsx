import { Workshop } from '@/components/design-system/workshop';
export const metadata = { title: 'Design system' };
export default function ComponentWorkshop() {
  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Engineering / UI</p>
          <h1>Design system</h1>
          <p className="lead">
            The shared foundations and components for every product. Explore both themes and
            interact with the examples.
          </p>
        </div>
      </header>
      <Workshop />
    </div>
  );
}

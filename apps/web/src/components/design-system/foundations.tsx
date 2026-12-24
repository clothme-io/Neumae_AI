import { Card, Badge } from '@neumae/ui';
const palette = [
  ['Canvas', 'canvas'],
  ['Surface', 'surface'],
  ['Ink', 'ink'],
  ['Muted', 'muted'],
  ['Border', 'line'],
  ['Primary', 'primary'],
  ['Success', 'success'],
  ['Warning', 'warning'],
  ['Error', 'danger'],
  ['Information', 'info'],
];
export function Foundations() {
  return (
    <div className="workshop-stack">
      <Card className="workshop-section">
        <div className="workshop-section-heading">
          <div>
            <h2>Semantic color</h2>
            <p>One palette, two appearances. Use color roles rather than literal hex values.</p>
          </div>
          <Badge>Theme-aware</Badge>
        </div>
        <div className="workshop-palette">
          {palette.map(([name, token]) => (
            <div key={token} className="workshop-color">
              <div className="workshop-swatch" style={{ background: `var(--${token})` }} />
              <strong>{name}</strong>
              <code>--{token}</code>
            </div>
          ))}
        </div>
      </Card>
      <div className="workshop-grid">
        <Card className="workshop-section">
          <div className="workshop-section-heading">
            <div>
              <h2>Typography</h2>
              <p>Geist Sans for reading, Geist Mono for technical information.</p>
            </div>
          </div>
          <div className="workshop-type">
            <div>
              <span className="type-display">Intelligence without boundaries.</span>
              <code>Display · 34 / 650</code>
            </div>
            <div>
              <span className="type-heading">Build with confidence.</span>
              <code>Heading · 24 / 650</code>
            </div>
            <div>
              <span className="type-body">A shared design language across every product.</span>
              <code>Body · 14 / 400</code>
            </div>
            <div>
              <span className="type-mono">workspace / model / v0.1</span>
              <code>Mono · 13 / 400</code>
            </div>
          </div>
        </Card>
        <Card className="workshop-section">
          <div className="workshop-section-heading">
            <div>
              <h2>Spacing & surfaces</h2>
              <p>A restrained four-pixel scale and consistent corners.</p>
            </div>
          </div>
          <div className="workshop-spaces">
            {[1, 2, 3, 4, 6, 8, 12].map((n) => (
              <div key={n}>
                <span>{n * 4}px</span>
                <div style={{ width: `var(--space-${n})` }} />
              </div>
            ))}
          </div>
          <div className="workshop-radius">
            {[
              ['Small', 'sm'],
              ['Medium', 'md'],
              ['Large', 'lg'],
            ].map(([label, token]) => (
              <div key={token}>
                <div style={{ borderRadius: `var(--radius-${token})` }} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

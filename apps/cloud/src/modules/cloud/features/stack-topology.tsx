import { Card } from '@neumae/ui';
import { type StackNode } from '../domain/stack-builder';

const layers: readonly StackNode['layer'][] = ['Foundation', 'Data', 'Application', 'Operations'];
export function StackTopology({ nodes }: { nodes: readonly StackNode[] }) {
  return (
    <div className="cloud-stack-topology" aria-label="Stack topology">
      {layers.map((layer) => {
        const members = nodes.filter((n) => n.layer === layer);
        return members.length ? (
          <div key={layer} className="cloud-stack-layer">
            <h3>{layer}</h3>
            <div className="cloud-stack-nodes">
              {members.map((n) => (
                <Card key={n.id} className="cloud-stack-node">
                  <strong>{n.name}</strong>
                  <p>{n.description}</p>
                  {n.dependencies.length > 0 && (
                    <p className="muted-copy">
                      Depends on:{' '}
                      {n.dependencies
                        .map((id) => nodes.find((item) => item.id === id)?.name ?? id)
                        .join(', ')}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          </div>
        ) : null;
      })}
    </div>
  );
}

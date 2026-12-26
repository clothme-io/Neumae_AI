'use client';
import { Button, Card } from '@neumae/ui';
export default function ErrorView({ reset }: { error: Error; reset: () => void }) {
  return (
    <Card className="empty-state">
      <h1>Could not load the workspace</h1>
      <p>Try again to reload the page.</p>
      <Button onClick={reset}>Retry</Button>
    </Card>
  );
}

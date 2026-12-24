import { Card, Skeleton } from '@neumae/ui';
export default function Loading() {
  return (
    <div className="page-stack" role="status">
      <h1>Loading workspace</h1>
      <Card>
        <Skeleton className="skeleton" />
      </Card>
    </div>
  );
}

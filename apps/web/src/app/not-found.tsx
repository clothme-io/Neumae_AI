import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <p>This model or page is not available.</p>
      <Link className="ui-button ui-button--primary" href="/labs/models">
        Back to registry
      </Link>
    </main>
  );
}

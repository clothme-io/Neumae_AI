import Link from 'next/link';
import { buttonClass } from '@neumae/ui';
export default function NotFound() {
  return (
    <main className="ai-auth" id="main">
      <div className="ai-auth-panel">
        <h1>Page not found</h1>
        <p>This preview resource does not exist.</p>
        <Link className={buttonClass('primary')} href="/workspace">
          Return to workspace
        </Link>
        <Link href="/">Neumae AI home</Link>
      </div>
    </main>
  );
}

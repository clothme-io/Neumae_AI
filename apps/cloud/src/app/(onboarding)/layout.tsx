import { FocusedShell } from '@neumae/account/chrome';
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <FocusedShell connected={process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected'}>
      {children}
    </FocusedShell>
  );
}

import { FocusedShell } from '@neumae/account/chrome';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <FocusedShell>{children}</FocusedShell>;
}

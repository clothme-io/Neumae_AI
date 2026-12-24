import { FocusedShell } from '@/components/focused-shell';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <FocusedShell>{children}</FocusedShell>;
}

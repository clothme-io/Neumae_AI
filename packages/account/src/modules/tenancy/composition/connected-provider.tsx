'use client';
import type { ReactNode } from 'react';
import { ConnectedContext } from '../features/connected-context';
import { connectedRepository } from '../infrastructure/connected-api';
export function ConnectedAccountProvider({ children }: { children: ReactNode }) {
  return (
    <ConnectedContext
      enabled={process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected'}
      repository={connectedRepository}
    >
      {children}
    </ConnectedContext>
  );
}

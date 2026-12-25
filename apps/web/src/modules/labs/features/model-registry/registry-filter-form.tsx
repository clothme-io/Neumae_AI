'use client';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

// Keep shareable GET filters without reloading the account's local preview state.
export function RegistryFilterForm({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <form
      className="filter-row"
      action="/labs/models"
      method="get"
      onSubmit={(event) => {
        event.preventDefault();
        const query = new URLSearchParams();
        new FormData(event.currentTarget).forEach((value, name) => {
          if (typeof value === 'string') query.set(name, value);
        });
        router.push('/labs/models?' + query.toString());
      }}
    >
      {children}
    </form>
  );
}

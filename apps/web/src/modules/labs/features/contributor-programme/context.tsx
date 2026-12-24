'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ContributorCommand, ContributorScope } from '@neumae/contracts';
import type { ContributorRepository } from '../../application/ports/contributor-repository';
import { contributorUseCases } from '../../application/use-cases/contributors';
import { reviewer } from '../../domain/contributors';
type Views = Omit<ReturnType<typeof contributorUseCases>, 'execute'>;
type ContextValue = Views & {
  scope: ContributorScope | null;
  displayName: string;
  reviewer: ReturnType<typeof reviewer>;
  dispatch: (
    command: ContributorCommand,
  ) => { ok: true; message: string } | { ok: false; error: string };
};
const Context = createContext<ContextValue | null>(null);
export function ContributorSession({
  repository,
  scope,
  displayName,
  children,
}: {
  repository: ContributorRepository;
  scope: ContributorScope | null;
  displayName: string;
  children: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState(repository.initial);
  const { execute, ...views } = contributorUseCases(repository, snapshot, scope, displayName);
  function dispatch(command: ContributorCommand) {
    const result = execute(command);
    if (!result.ok) return result;
    setSnapshot(result.snapshot);
    return { ok: true as const, message: result.message };
  }
  return (
    <Context.Provider value={{ ...views, scope, displayName, reviewer: reviewer(scope), dispatch }}>
      {children}
    </Context.Provider>
  );
}
export function useContributor() {
  const value = useContext(Context);
  if (!value) throw new Error('Contributor programme provider missing.');
  return value;
}

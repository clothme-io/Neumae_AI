'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ResearchCommand } from '@neumae/contracts';
import type { ResearchRepository } from '../../application/ports/research-repository';
import { researchUseCases } from '../../application/use-cases/research';
import type { ResearchActor } from '../../domain/research';
type Value = Omit<ReturnType<typeof researchUseCases>, 'execute'> & {
  actor: ResearchActor;
  dispatch: (
    command: ResearchCommand,
  ) => { ok: true; message: string; projectId?: string } | { ok: false; error: string };
};
const Context = createContext<Value | null>(null);
export function ResearchSession({
  repository,
  actor,
  children,
}: {
  repository: ResearchRepository;
  actor: ResearchActor;
  children: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState(repository.initial);
  const { execute, ...views } = researchUseCases(repository, snapshot, actor);
  function dispatch(command: ResearchCommand) {
    const r = execute(command);
    if (!r.ok) return r;
    setSnapshot(r.snapshot);
    return { ok: true as const, message: r.message, projectId: r.projectId };
  }
  return <Context.Provider value={{ ...views, actor, dispatch }}>{children}</Context.Provider>;
}
export function useResearch() {
  const value = useContext(Context);
  if (!value) throw new Error('Research preview provider missing.');
  return value;
}

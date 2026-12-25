'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { CandidateCommand } from '@neumae/contracts';
import type { CandidateEnvironment } from '../../domain/release-candidates';
import type { CandidateRepository } from '../../application/ports/candidate-repository';
import { candidateUseCases } from '../../application/use-cases/release-candidates';
type Value = Omit<ReturnType<typeof candidateUseCases>, 'execute'> & {
  env: CandidateEnvironment;
  dispatch: (
    cmd: CandidateCommand,
  ) => { ok: true; id: string; message: string } | { ok: false; error: string };
};
const Context = createContext<Value | null>(null);
export function CandidateSession({
  repo,
  env,
  children,
}: {
  repo: CandidateRepository;
  env: CandidateEnvironment;
  children: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState(repo.initial);
  const { execute, ...views } = candidateUseCases(repo, snapshot, env);
  function dispatch(cmd: CandidateCommand) {
    const r = execute(cmd);
    if (!r.ok) return r;
    setSnapshot(r.snapshot);
    return { ok: true as const, id: r.id, message: r.message };
  }
  return <Context.Provider value={{ ...views, env, dispatch }}>{children}</Context.Provider>;
}
export function useReleaseCandidates() {
  const v = useContext(Context);
  if (!v) throw Error('Release candidate preview provider missing.');
  return v;
}

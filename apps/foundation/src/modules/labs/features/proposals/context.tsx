'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ProposalCommand } from '@neumae/contracts';
import type { ProposalRepository } from '../../application/ports/proposal-repository';
import type { ProposalEnvironment } from '../../domain/proposals';
import { proposalUseCases } from '../../application/use-cases/proposals';
type Value = Omit<ReturnType<typeof proposalUseCases>, 'execute'> & {
  env: ProposalEnvironment;
  dispatch: (
    c: ProposalCommand,
  ) => { ok: true; id: string; message: string } | { ok: false; error: string };
};
const Context = createContext<Value | null>(null);
export function ProposalSession({
  repo,
  env,
  children,
}: {
  repo: ProposalRepository;
  env: ProposalEnvironment;
  children: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState(repo.initial);
  const { execute, ...views } = proposalUseCases(repo, snapshot, env);
  function dispatch(c: ProposalCommand) {
    const r = execute(c);
    if (!r.ok) return r;
    setSnapshot(r.snapshot);
    return { ok: true as const, id: r.id, message: r.message };
  }
  return <Context.Provider value={{ ...views, env, dispatch }}>{children}</Context.Provider>;
}
export function useProposals() {
  const v = useContext(Context);
  if (!v) throw Error('Proposal preview provider missing.');
  return v;
}

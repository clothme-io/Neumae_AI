'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { DatasetCommand } from '@neumae/contracts';
import type { DatasetRepository } from '../application/ports/dataset-repository';
import type { DatasetActor, DatasetProjectPort } from '../domain/dataset';
import { datasetUseCases } from '../application/use-cases/datasets';
type Value = Omit<ReturnType<typeof datasetUseCases>, 'execute'> & {
  actor: DatasetActor;
  dispatch: (
    c: DatasetCommand,
  ) => { ok: true; message: string; datasetId?: string } | { ok: false; error: string };
};
const Context = createContext<Value | null>(null);
export function DatasetSession({
  repo,
  actor,
  projects,
  children,
}: {
  repo: DatasetRepository;
  actor: DatasetActor;
  projects: DatasetProjectPort;
  children: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState(repo.initial);
  const { execute, ...views } = datasetUseCases(repo, snapshot, actor, projects);
  function dispatch(c: DatasetCommand) {
    const r = execute(c);
    if (!r.ok) return r;
    setSnapshot(r.snapshot);
    return { ok: true as const, message: r.message, datasetId: r.datasetId };
  }
  return <Context.Provider value={{ ...views, actor, dispatch }}>{children}</Context.Provider>;
}
export function useDatasets() {
  const value = useContext(Context);
  if (!value) throw Error('Dataset preview provider missing.');
  return value;
}

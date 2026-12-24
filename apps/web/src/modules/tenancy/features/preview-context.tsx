'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { PreviewCommand, PreviewResult, PreviewState } from '@neumae/contracts';
import { executePreview, type PreviewRepository } from '../application/preview-repository';
type ContextValue = { state: PreviewState; dispatch: (command: PreviewCommand) => PreviewResult };
const Context = createContext<ContextValue | null>(null);
export function PreviewProvider({
  repository,
  children,
}: {
  repository: PreviewRepository;
  children: ReactNode;
}) {
  const [state, setState] = useState(() => repository.initial());
  function dispatch(command: PreviewCommand) {
    const result = executePreview(repository, state, command);
    if (result.ok) setState(result.state);
    return result;
  }
  return <Context.Provider value={{ state, dispatch }}>{children}</Context.Provider>;
}
export function usePreview() {
  const value = useContext(Context);
  if (!value) throw new Error('Preview provider missing');
  return value;
}

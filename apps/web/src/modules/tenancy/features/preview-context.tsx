'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { PreviewCommand, PreviewResult, PreviewState } from '@neumae/contracts';
import { executePreview, type PreviewRepository } from '../application/preview-repository';
type ContextValue = {
  state: PreviewState;
  sessionRevision: number;
  dispatch: (command: PreviewCommand) => PreviewResult;
};
const Context = createContext<ContextValue | null>(null);
export function PreviewProvider({
  repository,
  children,
}: {
  repository: PreviewRepository;
  children: ReactNode;
}) {
  const [state, setState] = useState(() => repository.initial());
  const [sessionRevision, setSessionRevision] = useState(0);
  function dispatch(command: PreviewCommand) {
    const result = executePreview(repository, state, command);
    if (result.ok) {
      setState(result.state);
      if (['sign-in', 'sign-out', 'register', 'verify-registration'].includes(command.type))
        setSessionRevision((value) => value + 1);
    }
    return result;
  }
  return (
    <Context.Provider value={{ state, dispatch, sessionRevision }}>{children}</Context.Provider>
  );
}
export function usePreview() {
  const value = useContext(Context);
  if (!value) throw new Error('Preview provider missing');
  return value;
}

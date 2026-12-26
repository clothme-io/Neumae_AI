'use client';
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import type { AccountSnapshot } from '@neumae/contracts';
import type { ConnectedRepository } from '../application/connected-repository';
type State =
  | { status: 'loading' | 'signed-out' | 'error'; account: null }
  | { status: 'ready'; account: AccountSnapshot };
type Value = {
  enabled: boolean;
  state: State;
  repository: ConnectedRepository;
  refresh: () => Promise<void>;
  clear: () => void;
};
const Context = createContext<Value | null>(null);
export function ConnectedContext({
  enabled,
  repository,
  children,
}: {
  enabled: boolean;
  repository: ConnectedRepository;
  children: ReactNode;
}) {
  const [state, setState] = useState<State>(
    enabled ? { status: 'loading', account: null } : { status: 'signed-out', account: null },
  );
  const generation = useRef(0);
  const clear = useCallback(() => {
    generation.current++;
    setState({ status: 'signed-out', account: null });
  }, []);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const id = ++generation.current;
    try {
      const account = await repository.account();
      if (generation.current === id)
        setState(account ? { status: 'ready', account } : { status: 'signed-out', account: null });
    } catch {
      if (generation.current === id) setState({ status: 'error', account: null });
    }
  }, [enabled, repository]);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    const check = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      generation.current++;
      window.clearTimeout(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [enabled, refresh]);
  return (
    <Context.Provider value={{ enabled, state, repository, refresh, clear }}>
      {children}
    </Context.Provider>
  );
}
export function useConnectedAccount() {
  return useContext(Context);
}

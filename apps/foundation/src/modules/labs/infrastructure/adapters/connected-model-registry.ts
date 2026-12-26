import type { ConnectedModelRegistryRepository } from '../../application/ports/connected-model-registry';
async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch('/api/account/models/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(
      (
        {
          400: 'Check the model documentation and artifact manifest.',
          401: 'Log in again.',
          403: 'This action requires independent model release authority and strong authentication.',
          404: 'Model project or version unavailable.',
          409: 'A project or version already exists. Refresh before retrying.',
        } as Record<number, string>
      )[response.status] ?? 'The model registry is unavailable.',
    );
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}
export const modelRegistryRepository: ConnectedModelRegistryRepository = {
  state: () => request('manage'),
  createProject: (input) => request('projects', input),
  createVersion: (id, input) => request('projects/' + encodeURIComponent(id) + '/versions', input),
  action: (id, input) => request('versions/' + encodeURIComponent(id) + '/actions', input),
  registry: () => request('registry'),
};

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
          409: 'The operation conflicts with current state. Verify the artifact and refresh before retrying.',
        } as Record<number, string>
      )[response.status] ?? 'The model registry is unavailable.',
    );
  return [202, 204].includes(response.status) ? (undefined as T) : ((await response.json()) as T);
}
export const modelRegistryRepository: ConnectedModelRegistryRepository = {
  state: () => request('manage'),
  createProject: (input) => request('projects', input),
  createVersion: (id, input) => request('projects/' + encodeURIComponent(id) + '/versions', input),
  action: (id, input) => request('versions/' + encodeURIComponent(id) + '/actions', input),
  artifact: (id) => request('versions/' + encodeURIComponent(id) + '/artifact'),
  verifyArtifact: (id) => request('versions/' + encodeURIComponent(id) + '/artifact/verify', {}),
  uploadChunk: async (id, index, data) => {
    const response = await fetch(
      '/api/account/models/versions/' + encodeURIComponent(id) + '/artifact/chunks/' + index,
      {
        method: 'PUT',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/octet-stream' },
        body: data,
      },
    );
    if (!response.ok)
      throw new Error(
        'Chunk was not accepted. Refresh progress and select the same file to resume.',
      );
  },
  downloadChunk: async (id, index) => {
    const response = await fetch(
      '/api/account/models/versions/' + encodeURIComponent(id) + '/artifact/chunks/' + index,
      { cache: 'no-store', credentials: 'same-origin' },
    );
    if (!response.ok) throw new Error('Download unavailable.');
    return {
      data: await response.arrayBuffer(),
      sha256: response.headers.get('x-artifact-sha256'),
    };
  },
  registry: () => request('registry'),
};

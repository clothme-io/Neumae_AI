import type {
  ConnectedCloudRepository,
  ConnectedCloudScope,
} from '../application/connected-cloud-repository';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(value: string) {
  if (!uuid.test(value)) throw new Error('Invalid resource reference.');
  return value;
}
export function createConnectedCloudRepository(
  scope: ConnectedCloudScope,
): ConnectedCloudRepository {
  const prefix =
    '/api/account/tenants/' +
    id(scope.tenantId) +
    '/workspaces/' +
    id(scope.workspaceId) +
    '/cloud/';
  async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(prefix + path, {
      ...options,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
    });
    if (!response.ok) {
      const message =
        response.status === 401
          ? 'Your session has expired. Sign in again.'
          : response.status === 403
            ? 'You do not have permission for this operation.'
            : response.status === 404
              ? 'The resource is unavailable.'
              : response.status === 409
                ? 'The record changed or a limit was reached. Refresh before retrying.'
                : response.status === 400 || response.status === 422
                  ? 'Check the submitted information.'
                  : 'Cloud service unavailable. Try again.';
      throw new Error(message);
    }
    return (await response.json()) as T;
  }
  const project = (value: string) => 'projects/' + id(value);
  const post = (body: unknown): RequestInit => ({
    method: 'POST',
    body: JSON.stringify(body),
  });
  return {
    list: (signal) => request('projects', { signal }),
    detail: (value, signal) => request(project(value), { signal }),
    create: (input) => request('projects', post(input)),
    update: (value, input) =>
      request(project(value), { method: 'PATCH', body: JSON.stringify(input) }),
    environment: (value, input) => request(project(value) + '/environments', post(input)),
    service: (value, input) => request(project(value) + '/services', post(input)),
    providers: (signal) => request('providers', { signal }),
    policies: (signal) => request('pricing/policies', { signal }),
    templates: (signal) => request('templates', { signal }),
  };
}

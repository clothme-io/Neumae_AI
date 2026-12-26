import type { ConnectedContributorRepository } from '../../application/ports/connected-contributor-repository';
async function request<T>(path: string, method = 'GET', input?: unknown): Promise<T> {
  const res = await fetch('/api/account/contributors/' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: input === undefined ? undefined : { 'content-type': 'application/json' },
    body: input === undefined ? undefined : JSON.stringify(input),
  });
  if (!res.ok)
    throw new Error(
      (
        {
          400: 'Check your entries and try again.',
          401: 'Log in again to continue.',
          403: 'This action is not authorized. Review and designation require a verified programme grant and strong authentication.',
          404: 'This record is unavailable.',
          409: 'The application has changed or already exists. Refresh to continue.',
        } as Record<number, string>
      )[res.status] ?? 'The contributor programme is unavailable. Try again later.',
    );
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
export const connectedContributorRepository: ConnectedContributorRepository = {
  state: () => request('me'),
  submit: (input) => request('applications', 'POST', input),
  applicantAction: (id, input) =>
    request('application/' + encodeURIComponent(id) + '/actions', 'POST', input),
  review: () => request('review'),
  reviewAction: (id, input) =>
    request('review/' + encodeURIComponent(id) + '/actions', 'POST', input),
  profile: (input) => request('profile', 'PATCH', input),
  members: () => request('members'),
  designation: (id, input) =>
    request('members/' + encodeURIComponent(id) + '/designation', 'PATCH', input),
  directory: () => request('directory'),
};

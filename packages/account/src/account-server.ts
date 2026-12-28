import 'server-only';
const uuid = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const routes: ReadonlyArray<[string, RegExp]> = [
  ['GET', /^(auth\/(login|register|callback)|me|sessions)$/],
  ['POST', /^(auth\/logout|onboarding\/complete|invitations\/accept)$/],
  ['POST', /^tenants$/],
  ['PATCH', new RegExp('^tenants/' + uuid + '$')],
  ['POST', new RegExp('^tenants/' + uuid + '/workspaces$')],
  ['GET', new RegExp('^tenants/' + uuid + '/workspaces/' + uuid + '$')],
  ['PATCH', new RegExp('^tenants/' + uuid + '/workspaces/' + uuid + '$')],
  ['GET', new RegExp('^tenants/' + uuid + '/invitations$')],
  ['DELETE', new RegExp('^tenants/' + uuid + '/members/' + uuid + '$')],
  ['DELETE', new RegExp('^tenants/' + uuid + '/workspaces/' + uuid + '/members/' + uuid + '$')],
  ['DELETE', new RegExp('^sessions/' + uuid + '$')],
  ['GET', new RegExp('^tenants/' + uuid + '/members$')],
  ['POST', new RegExp('^tenants/' + uuid + '/invitations$')],
  ['DELETE', new RegExp('^tenants/' + uuid + '/invitations/' + uuid + '$')],
  ['PATCH', new RegExp('^tenants/' + uuid + '/members/' + uuid + '$')],
  ['POST', new RegExp('^tenants/' + uuid + '/workspaces/' + uuid + '/members/' + uuid + '$')],
];
// Explicit Cloud account routes; resource provisioning and operator endpoints are never proxied.
const cloudScope = 'tenants/' + uuid + '/workspaces/' + uuid + '/cloud/';
const cloudProject = 'projects/' + uuid;
const cloudRoutes: ReadonlyArray<[string, RegExp]> = [
  ['GET', new RegExp('^' + cloudScope + '(projects|providers|pricing/policies|templates)$')],
  ['POST', new RegExp('^' + cloudScope + 'projects$')],
  ['GET', new RegExp('^' + cloudScope + cloudProject + '$')],
  ['PATCH', new RegExp('^' + cloudScope + cloudProject + '$')],
  ['POST', new RegExp('^' + cloudScope + cloudProject + '/(environments|services)$')],
  ['PATCH', new RegExp('^' + cloudScope + cloudProject + '/(environments|services)/' + uuid + '$')],
];
const contributorRoutes: ReadonlyArray<[string, RegExp]> = [
  ['GET', /^contributors\/(me|review|directory|members)$/],
  ['POST', /^contributors\/applications$/],
  ['POST', new RegExp('^contributors/(application|review)/' + uuid + '/actions$')],
  ['PATCH', /^contributors\/profile$/],
  ['PATCH', new RegExp('^contributors/members/' + uuid + '/designation$')],
];
const artifactChunk = new RegExp(
  '^models/versions/' + uuid + '/artifact/chunks/(0|[1-9][0-9]{0,3})$',
);
const modelRoutes: ReadonlyArray<[string, RegExp]> = [
  ['GET', /^models\/(manage|registry)$/],
  ['GET', new RegExp('^models/versions/' + uuid + '/artifact$')],
  ['POST', new RegExp('^models/versions/' + uuid + '/artifact/verify$')],
  ['GET', artifactChunk],
  ['PUT', artifactChunk],
  ['POST', /^models\/projects$/],
  ['POST', new RegExp('^models/projects/' + uuid + '/versions$')],
  ['POST', new RegExp('^models/versions/' + uuid + '/actions$')],
];
function error(status: number, message: string) {
  return Response.json({ message }, { status, headers: { 'cache-control': 'no-store' } });
}
export async function proxyAccount(
  request: Request,
  parts: string[],
  surface: 'foundation' | 'cloud',
) {
  if (
    process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE !== 'connected' ||
    process.env.NEUMAE_ACCOUNT_MODE !== 'connected'
  )
    return error(503, 'Account services are disabled.');
  const path = parts.join('/');
  if (
    ![
      ...routes,
      ...(surface === 'foundation' ? [...contributorRoutes, ...modelRoutes] : cloudRoutes),
    ].some(([method, pattern]) => method === request.method && pattern.test(path))
  )
    return error(404, 'Route unavailable.');
  try {
    const base = new URL(process.env.NEUMAE_ACCOUNT_API_URL ?? '');
    if (
      !['http:', 'https:'].includes(base.protocol) ||
      base.username ||
      base.password ||
      base.pathname !== '/' ||
      base.search ||
      base.hash
    )
      return error(503, 'Account services are unavailable.');
    const destination = new URL('/api/v1/account/' + path, base);
    if (path === 'auth/callback') destination.search = new URL(request.url).search;
    const headers = new Headers();
    const accountCookies = new Set([
      `__Host-neumae-${surface}-session`,
      `__Host-neumae-${surface}-flow`,
      `neumae-local-${surface}-session`,
      `neumae-local-${surface}-flow`,
    ]);
    const cookies = request.headers
      .get('cookie')
      ?.split(';')
      .filter((pair) => accountCookies.has(pair.trim().split('=')[0] ?? ''))
      .join('; ');
    if (cookies) headers.set('cookie', cookies);
    const origin = request.headers.get('origin');
    if (origin) headers.set('origin', origin);
    const binary = surface === 'foundation' && request.method === 'PUT' && artifactChunk.test(path);
    if (binary && request.headers.get('content-type') !== 'application/octet-stream')
      return error(400, 'An artifact chunk must be binary.');
    let body: string | Uint8Array<ArrayBuffer> | undefined;
    if (request.body) {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > (binary ? 4 * 1024 * 1024 : 16384)) {
          await reader.cancel();
          return error(413, 'Request is too large.');
        }
        chunks.push(value);
      }
      body = binary
        ? new Uint8Array(Buffer.concat(chunks))
        : Buffer.concat(chunks).toString('utf8');
      headers.set('content-type', request.headers.get('content-type') ?? 'application/json');
    }
    const upstream = await fetch(destination, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(25000),
    });
    const resultHeaders = new Headers({
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    });
    for (const key of [
      'content-type',
      'location',
      'x-request-id',
      'content-disposition',
      'x-artifact-sha256',
    ]) {
      const value = upstream.headers.get(key);
      if (value) resultHeaders.set(key, value);
    }
    for (const value of upstream.headers.getSetCookie()) resultHeaders.append('set-cookie', value);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: resultHeaders,
    });
  } catch {
    return error(503, 'Account services are unavailable.');
  }
}

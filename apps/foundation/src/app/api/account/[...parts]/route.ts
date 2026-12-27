import { proxyAccount } from '@neumae/account/server';
type Context = { params: Promise<{ parts: string[] }> };
async function handler(request: Request, context: Context) {
  return proxyAccount(request, (await context.params).parts, 'foundation');
}
export const GET = handler;
export const POST = handler;
export const DELETE = handler;
export const PATCH = handler;
export const PUT = handler;

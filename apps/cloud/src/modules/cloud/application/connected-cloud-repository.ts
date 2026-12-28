import type {
  CloudProjectCreate,
  CloudProjectUpdate,
  CloudProjectRecord,
  CloudProjectDetail,
  CloudEnvironmentCreate,
  CloudEnvironmentRecord,
  CloudServicePlanCreate,
  CloudServicePlanRecord,
  CloudProviderCatalog,
  CloudPricingPolicy,
  CloudTemplateVersion,
} from '@neumae/contracts';

export type ConnectedCloudScope = Readonly<{
  tenantId: string;
  workspaceId: string;
  identityId: string;
}>;

export interface ConnectedCloudRepository {
  list(signal?: AbortSignal): Promise<CloudProjectRecord[]>;
  detail(id: string, signal?: AbortSignal): Promise<CloudProjectDetail>;
  create(input: CloudProjectCreate): Promise<CloudProjectDetail>;
  update(id: string, input: CloudProjectUpdate): Promise<CloudProjectDetail>;
  environment(id: string, input: CloudEnvironmentCreate): Promise<CloudEnvironmentRecord>;
  service(id: string, input: CloudServicePlanCreate): Promise<CloudServicePlanRecord>;
  providers(signal?: AbortSignal): Promise<CloudProviderCatalog[]>;
  policies(signal?: AbortSignal): Promise<CloudPricingPolicy[]>;
  templates(signal?: AbortSignal): Promise<CloudTemplateVersion[]>;
}

/** Convert USD text to exact integer cents; empty is the explicit unset value. */
export function budgetMinor(input: string): string {
  const value = input.trim();
  if (!value) return '';
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value))
    throw new Error('Enter a positive USD budget with up to two decimal places.');
  const [dollars, cents = ''] = value.split('.');
  const minor = Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
  if (minor === 0 || minor > 999999999) throw new Error('Budget is outside the supported range.');
  return String(minor);
}
export function budgetDollars(minor: string) {
  if (!minor) return '';
  const value = minor.padStart(3, '0');
  return value.slice(0, -2) + '.' + value.slice(-2);
}

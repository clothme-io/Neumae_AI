import { type Environment, type Project, type Service } from './projects';
export const telemetryViews = ['Overview', 'Metrics', 'Logs', 'Traces', 'Alerts'] as const;
export const windows = ['Last hour', 'Last 24 hours'] as const;
export type TelemetryWindow = (typeof windows)[number];
export type Severity = 'Info' | 'Warning' | 'Error';
export type ExampleLog = { time: string; severity: Severity; message: string };
const logs: readonly ExampleLog[] = [
  { time: '5 min ago', severity: 'Info', message: 'Example health probe succeeded' },
  { time: '12 min ago', severity: 'Warning', message: 'Example request latency above target' },
  { time: '28 min ago', severity: 'Error', message: 'Example upstream request timed out' },
  { time: '3 hours ago', severity: 'Info', message: 'Example application started' },
];
export function filterExampleLogs(
  window: TelemetryWindow,
  severity: Severity | 'All',
  search: string,
) {
  return logs.filter(
    (log, index) =>
      (window === 'Last 24 hours' || index < 3) &&
      (severity === 'All' || log.severity === severity) &&
      log.message.toLowerCase().includes(search.trim().toLowerCase()),
  );
}
export function exampleMetrics(window: TelemetryWindow) {
  return window === 'Last hour'
    ? [
        { period: '60m', cpu: 22, memory: 40 },
        { period: '45m', cpu: 35, memory: 45 },
        { period: '30m', cpu: 62, memory: 51 },
        { period: '15m', cpu: 48, memory: 49 },
        { period: 'Now', cpu: 33, memory: 47 },
      ]
    : [
        { period: '24h', cpu: 18, memory: 30 },
        { period: '18h', cpu: 26, memory: 34 },
        { period: '12h', cpu: 55, memory: 43 },
        { period: '6h', cpu: 42, memory: 45 },
        { period: 'Now', cpu: 33, memory: 47 },
      ];
}
export function scopedServices(
  projects: readonly Project[],
  project: string,
  environment: Environment,
): readonly { project: Project; service: Service }[] {
  return projects
    .filter((p) => !project || p.id === project)
    .flatMap((p) =>
      p.services
        .filter((s) => s.environment === environment)
        .map((service) => ({ project: p, service })),
    );
}
export function operationsHref(
  path: 'observability' | 'pricing' | 'billing' | 'marketplace' | 'templates' | 'deployments',
  project?: string,
  environment?: Environment,
  service?: string,
) {
  const query = new URLSearchParams();
  if (project) query.set('project', project);
  if (environment) query.set('environment', environment);
  if (service && project) query.set('service', service);
  return '/cloud/' + path + (query.size ? '?' + query.toString() : '');
}

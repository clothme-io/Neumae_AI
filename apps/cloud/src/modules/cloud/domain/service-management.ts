export type SimulatedService = Readonly<{
  status: 'stopped' | 'running' | 'deleted';
  size: 'Small' | 'Medium' | 'Large';
  activity: readonly string[];
}>;
export const initialSimulatedService: SimulatedService = {
  status: 'stopped',
  size: 'Small',
  activity: [],
};
export type SimulatedAction =
  | { type: 'start' | 'stop' | 'restart' | 'delete' }
  | { type: 'resize'; size: SimulatedService['size'] };
export function applySimulatedAction(
  service: SimulatedService,
  action: SimulatedAction,
): SimulatedService {
  if (service.status === 'deleted') return service;
  switch (action.type) {
    case 'start':
      return service.status === 'stopped'
        ? { ...service, status: 'running', activity: ['Example started', ...service.activity] }
        : service;
    case 'stop':
      return service.status === 'running'
        ? { ...service, status: 'stopped', activity: ['Example stopped', ...service.activity] }
        : service;
    case 'restart':
      return service.status === 'running'
        ? { ...service, activity: ['Example restarted', ...service.activity] }
        : service;
    case 'resize':
      return service.status === 'stopped' && action.size !== service.size
        ? {
            ...service,
            size: action.size,
            activity: ['Example resized to ' + action.size, ...service.activity],
          }
        : service;
    case 'delete':
      return service.status === 'stopped'
        ? { ...service, status: 'deleted', activity: ['Example deleted', ...service.activity] }
        : service;
  }
}

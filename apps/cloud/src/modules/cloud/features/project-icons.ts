import {
  Activity,
  BrainCircuit,
  Database,
  FolderOpen,
  Radio,
  Rocket,
  Server,
  Zap,
  HardDrive,
  MessagesSquare,
  Network,
  Globe,
  GitMerge,
  ShieldCheck,
} from 'lucide-react';
import type { ServiceGoal } from '../domain/infra-plans';

export const projectIcons = {
  train: BrainCircuit,
  serve: Radio,
  app: Rocket,
  database: Database,
  storage: FolderOpen,
  cache: Zap,
  monitor: Activity,
  server: Server,
  volume: HardDrive,
  messaging: MessagesSquare,
  network: Network,
  dns: Globe,
  'load-balancer': GitMerge,
  backups: ShieldCheck,
} satisfies Record<ServiceGoal, typeof Server>;

import {
  Activity,
  BrainCircuit,
  Database,
  FolderOpen,
  Radio,
  Rocket,
  Server,
  Zap,
} from 'lucide-react';
import type { GoalId } from '../domain/goals';

export const projectIcons = {
  train: BrainCircuit,
  serve: Radio,
  app: Rocket,
  database: Database,
  storage: FolderOpen,
  cache: Zap,
  monitor: Activity,
  server: Server,
} satisfies Record<GoalId, typeof Server>;

import type {
  ModelProjectInput,
  ModelVersionInput,
  ModelRegistryState,
  ModelReleaseAction,
  ModelPublicRelease,
} from '@neumae/contracts';
export interface ConnectedModelRegistryRepository {
  state(): Promise<ModelRegistryState>;
  createProject(input: ModelProjectInput): Promise<void>;
  createVersion(project: string, input: ModelVersionInput): Promise<void>;
  action(version: string, input: ModelReleaseAction): Promise<void>;
  registry(): Promise<readonly ModelPublicRelease[]>;
}

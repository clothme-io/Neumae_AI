import type {
  ModelProjectInput,
  ModelVersionInput,
  ModelRegistryState,
  ModelReleaseAction,
  ModelPublicRelease,
  ModelArtifactProgress,
} from '@neumae/contracts';
export interface ConnectedModelRegistryRepository {
  state(): Promise<ModelRegistryState>;
  createProject(input: ModelProjectInput): Promise<void>;
  createVersion(project: string, input: ModelVersionInput): Promise<void>;
  action(version: string, input: ModelReleaseAction): Promise<void>;
  artifact(version: string): Promise<ModelArtifactProgress>;
  uploadChunk(version: string, index: number, data: Blob): Promise<void>;
  downloadChunk(
    version: string,
    index: number,
  ): Promise<{ data: ArrayBuffer; sha256: string | null }>;
  verifyArtifact(version: string): Promise<void>;
  registry(): Promise<readonly ModelPublicRelease[]>;
}

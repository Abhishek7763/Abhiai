export type Capability =
  | "chat"
  | "reasoning"
  | "coding"
  | "vision"
  | "image"
  | "audio"
  | "documents"
  | "tools";

export interface ModelDefinition {
  id: string;
  providerId: string;
  label: string;
  capabilities: Capability[];
  enabled: boolean;
  priority: number;
}

export interface ModelGroup {
  id: string;
  label: string;
  description: string;
  members: string[];
}
export type MessageRole = 'user' | 'assistant';

export type PersonaId = 'assistant' | 'editor' | 'developer' | 'tutor';

export type ModelVersionId =
  | 'ghost-1.0'
  | 'ghost-1.2'
  | 'echo-2.0'
  | 'pulse-2.5'
  | 'spark-3.0'
  | 'prism-3.5'
  | 'nova-4.0'
  | 'cipher-4.5'
  | 'vector-5.0'
  | 'orbit-6.0'
  | 'apex-7.0'
  | 'sovereign-9.0';

export type AttachmentKind = 'image' | 'pdf' | 'text';

export interface DraftAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: AttachmentKind;
  size: number;
  data?: string; // raw base64 for image / pdf
  previewUrl?: string; // data URL for image thumbnail
  textContent?: string; // UTF-8 content for text / code / html files
}

export interface MessageAttachment {
  name: string;
  mimeType: string;
  kind: AttachmentKind;
  size: number;
  dataUrl?: string; // image or pdf data URL
  textContent?: string; // UTF-8 content for text / code / html files
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  createdAt: number;
  modelVersion?: ModelVersionId;
  attachments?: MessageAttachment[];
  /** Legacy single-image attachment kept for backward compatibility with saved chats */
  attachment?: {
    name: string;
    mimeType: string;
    dataUrl: string;
  };
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  persona: PersonaId;
  modelVersion?: ModelVersionId;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface PersonaConfig {
  id: PersonaId;
  name: string;
  shortDesc: string;
  greetingTitle: string;
  greetingSubtitle: string;
  suggestions: Array<{
    title: string;
    prompt: string;
  }>;
}

export interface ModelVersionConfig {
  id: ModelVersionId;
  tier: number;
  name: string;
  shortName: string;
  description: string;
}

export interface UserProfile {
  uid: string;
  nickname: string;
  bio?: string;
  email: string;
  defaultModelVersion: ModelVersionId;
}

export interface ProviderStatus {
  configured: boolean;
  systemName?: string;
  host: string | null;
  model: string | null;
  mode?: 'custom' | 'builtin' | null;
  versions?: Array<{ id: ModelVersionId; name: string; tier: number }>;
}

export interface HtmlPreviewState {
  title: string;
  code: string;
}

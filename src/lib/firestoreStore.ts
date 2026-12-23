import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type {
  ChatMessage,
  Conversation,
  ModelVersionId,
  PersonaId,
  UserProfile,
} from '../types/chat';
import { DEFAULT_MODEL_VERSION, MODEL_VERSIONS } from './models';
import { db, handleFirestoreError, OperationType } from './firebase';

const VALID_MODEL_IDS = new Set<string>(MODEL_VERSIONS.map((m) => m.id));
const VALID_PERSONAS = new Set<string>(['assistant', 'editor', 'developer', 'tutor']);

function normalizeModelId(val: unknown): ModelVersionId {
  return typeof val === 'string' && VALID_MODEL_IDS.has(val)
    ? (val as ModelVersionId)
    : DEFAULT_MODEL_VERSION;
}

function normalizePersona(val: unknown): PersonaId {
  return typeof val === 'string' && VALID_PERSONAS.has(val)
    ? (val as PersonaId)
    : 'assistant';
}

function toMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    return (ts as Timestamp).toMillis();
  }
  if (typeof ts === 'number') return ts;
  return Date.now();
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      nickname: String(data.nickname ?? '').slice(0, 40),
      bio: typeof data.bio === 'string' ? data.bio.slice(0, 240) : '',
      email: String(data.email ?? ''),
      defaultModelVersion: normalizeModelId(data.defaultModelVersion),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(input: {
  uid: string;
  email: string;
  nickname: string;
  bio?: string;
  defaultModelVersion: ModelVersionId;
}): Promise<UserProfile> {
  const path = `users/${input.uid}`;
  const nickname = input.nickname.trim().slice(0, 40);
  const bio = (input.bio ?? '').trim().slice(0, 240);
  const defaultModelVersion = normalizeModelId(input.defaultModelVersion);

  const payload: Record<string, unknown> = {
    uid: input.uid,
    nickname,
    email: input.email.trim().slice(0, 254),
    defaultModelVersion,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (bio) payload.bio = bio;

  try {
    await setDoc(doc(db, 'users', input.uid), payload);
    return {
      uid: input.uid,
      nickname,
      bio,
      email: input.email,
      defaultModelVersion,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    nickname: string;
    bio?: string;
    defaultModelVersion: ModelVersionId;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const nickname = updates.nickname.trim().slice(0, 40);
  const bio = (updates.bio ?? '').trim().slice(0, 240);
  const defaultModelVersion = normalizeModelId(updates.defaultModelVersion);

  try {
    await updateDoc(doc(db, 'users', uid), {
      nickname,
      bio,
      defaultModelVersion,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserConversations(uid: string): Promise<Conversation[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? 'Новый диалог').slice(0, 120),
        persona: normalizePersona(data.persona),
        modelVersion: normalizeModelId(data.modelVersion),
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
        messages: [],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchConversationMessages(
  uid: string,
  conversationId: string
): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const attachmentNames = Array.isArray(data.attachmentNames)
        ? data.attachmentNames.filter((n): n is string => typeof n === 'string')
        : [];
      return {
        id: d.id,
        role: data.role === 'assistant' ? 'assistant' : 'user',
        text: String(data.text ?? ''),
        createdAt: toMillis(data.createdAt),
        modelVersion: data.modelVersion
          ? normalizeModelId(data.modelVersion)
          : undefined,
        error: typeof data.error === 'string' && data.error ? data.error : undefined,
        attachments:
          attachmentNames.length > 0
            ? attachmentNames.map((name) => ({
                name,
                mimeType: 'application/octet-stream',
                kind: 'text',
                size: 0,
              }))
            : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversationDoc(
  uid: string,
  conv: {
    id: string;
    title: string;
    persona: PersonaId;
    modelVersion: ModelVersionId;
  }
): Promise<void> {
  const path = `users/${uid}/conversations/${conv.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', conv.id), {
      id: conv.id,
      ownerId: uid,
      title: (conv.title.trim() || 'Новый диалог').slice(0, 120),
      persona: normalizePersona(conv.persona),
      modelVersion: normalizeModelId(conv.modelVersion),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationDoc(
  uid: string,
  conversationId: string,
  updates: Partial<{
    title: string;
    persona: PersonaId;
    modelVersion: ModelVersionId;
  }>
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.title === 'string') {
    payload.title = (updates.title.trim() || 'Новый диалог').slice(0, 120);
  }
  if (updates.persona) {
    payload.persona = normalizePersona(updates.persona);
  }
  if (updates.modelVersion) {
    payload.modelVersion = normalizeModelId(updates.modelVersion);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createMessageDoc(
  uid: string,
  conversationId: string,
  msg: ChatMessage
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}/messages/${msg.id}`;
  const attachmentNames = (msg.attachments ?? [])
    .slice(0, 4)
    .map((a) => a.name.slice(0, 120));

  const payload: Record<string, unknown> = {
    id: msg.id,
    ownerId: uid,
    conversationId,
    role: msg.role,
    text: msg.text.slice(0, 40000),
    createdAt: serverTimestamp(),
  };
  if (msg.modelVersion) {
    payload.modelVersion = normalizeModelId(msg.modelVersion);
  }
  if (attachmentNames.length > 0) {
    payload.attachmentNames = attachmentNames;
  }
  if (msg.error) {
    payload.error = msg.error.slice(0, 600);
  }

  try {
    await setDoc(
      doc(db, 'users', uid, 'conversations', conversationId, 'messages', msg.id),
      payload
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMessageDoc(
  uid: string,
  conversationId: string,
  messageId: string,
  updates: { text: string; error?: string; modelVersion?: ModelVersionId }
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}/messages/${messageId}`;
  const payload: Record<string, unknown> = {
    text: updates.text.slice(0, 40000),
  };
  if (updates.error) {
    payload.error = updates.error.slice(0, 600);
  }
  if (updates.modelVersion) {
    payload.modelVersion = normalizeModelId(updates.modelVersion);
  }

  try {
    await updateDoc(
      doc(db, 'users', uid, 'conversations', conversationId, 'messages', messageId),
      payload
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationWithMessages(
  uid: string,
  conversationId: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgsQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const msgsSnap = await getDocs(msgsQuery);
    const batch = writeBatch(db);
    for (const msgDoc of msgsSnap.docs) {
      batch.delete(msgDoc.ref);
    }
    batch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteMessageDoc(
  uid: string,
  conversationId: string,
  messageId: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}/messages/${messageId}`;
  try {
    await deleteDoc(
      doc(db, 'users', uid, 'conversations', conversationId, 'messages', messageId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

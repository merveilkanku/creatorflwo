import { getScopedKey, StudioAudioScene } from './studioBridge';
import { saveMediaBlob } from './mediaDb';

export interface GeneratedMediaItem {
  id: string;
  type: 'video' | 'audio';
  title: string;
  description?: string;
  durationSec: number;
  sizeBytes?: number;
  mimeType?: string;
  mediaId?: string;
  remoteUrl?: string;
  scenes?: StudioAudioScene[];
  publishedTo?: Array<{ platform: string; url?: string; publishedAt: string }>;
  createdAt: string;
}

const HISTORY_STORAGE_KEY = 'cf_generated_history';
const PENDING_STUDIO_EDIT_KEY = 'cf_pending_studio_edit';
export const HISTORY_UPDATED_EVENT = 'cf-generated-history-updated';
export const STUDIO_EDIT_REQUESTED_EVENT = 'cf-studio-edit-requested';

export function loadGeneratedHistory(workspace?: string): GeneratedMediaItem[] {
  try {
    const raw = localStorage.getItem(getScopedKey(HISTORY_STORAGE_KEY, workspace));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistGeneratedHistory(items: GeneratedMediaItem[], workspace?: string): void {
  try {
    localStorage.setItem(getScopedKey(HISTORY_STORAGE_KEY, workspace), JSON.stringify(items.slice(0, 60)));
    window.dispatchEvent(new CustomEvent(HISTORY_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export async function addGeneratedHistoryItem(
  item: Omit<GeneratedMediaItem, 'id' | 'createdAt'>,
  blob?: Blob,
  workspace?: string
): Promise<GeneratedMediaItem> {
  const id = `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let mediaId = item.mediaId;

  if (blob) {
    mediaId = mediaId || `media-${id}`;
    await saveMediaBlob(mediaId, blob);
  }

  const newItem: GeneratedMediaItem = {
    ...item,
    id,
    mediaId,
    sizeBytes: blob ? blob.size : item.sizeBytes,
    mimeType: blob ? blob.type : item.mimeType,
    createdAt: new Date().toISOString(),
  };

  const existing = loadGeneratedHistory(workspace);
  persistGeneratedHistory([newItem, ...existing], workspace);
  return newItem;
}

export function markHistoryItemPublished(
  id: string,
  platform: string,
  url?: string,
  workspace?: string
): void {
  const existing = loadGeneratedHistory(workspace);
  const updated = existing.map((item) => {
    if (item.id !== id) return item;
    const prevPubs = item.publishedTo || [];
    return {
      ...item,
      publishedTo: [{ platform, url, publishedAt: new Date().toISOString() }, ...prevPubs],
    };
  });
  persistGeneratedHistory(updated, workspace);
}

export function removeGeneratedHistoryItem(id: string, workspace?: string): void {
  const existing = loadGeneratedHistory(workspace);
  persistGeneratedHistory(
    existing.filter((item) => item.id !== id),
    workspace
  );
}

export function setPendingStudioEdit(item: GeneratedMediaItem): void {
  try {
    localStorage.setItem(PENDING_STUDIO_EDIT_KEY, JSON.stringify(item));
    window.dispatchEvent(new CustomEvent(STUDIO_EDIT_REQUESTED_EVENT));
  } catch {
    // Ignore
  }
}

export function consumePendingStudioEdit(): GeneratedMediaItem | null {
  try {
    const raw = localStorage.getItem(PENDING_STUDIO_EDIT_KEY);
    if (!raw) return null;
    localStorage.removeItem(PENDING_STUDIO_EDIT_KEY);
    return JSON.parse(raw) as GeneratedMediaItem;
  } catch {
    return null;
  }
}

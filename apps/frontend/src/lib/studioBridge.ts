export interface StudioAudioScene {
  id: string;
  order: number;
  name: string;
  duration: string;
  durationSec: number;
  narration: string;
  subtitles: string;
  audioUrl: string;
  visualUrl: string;
  videoUrl?: string;
  visualMediaId?: string;
  videoMediaId?: string;
  audioMediaId?: string;
  mediaType?: 'image' | 'video';
  transition: string;
  createdAt: string;
}

export interface VoiceSegmentItem {
  id: string;
  order: number;
  text: string;
  subtitle?: string;
  confirmed: boolean;
  audioUrl?: string;
}

export const VIDEO_SCENES_STORAGE_KEY = 'cf_video_studio_scenes';
export const VOICE_QUEUE_STORAGE_KEY = 'cf_voice_segment_queue';
export const ACTIVE_WORKSPACE_KEY = 'cf_current_workspace';
export const STUDIO_UPDATED_EVENT = 'cf-studio-updated';
export const WORKSPACE_CHANGED_EVENT = 'cf-workspace-changed';

export function getCurrentWorkspaceName(): string {
  try {
    return localStorage.getItem(ACTIVE_WORKSPACE_KEY) || 'Studio Principal';
  } catch {
    return 'Studio Principal';
  }
}

export function getScopedKey(baseKey: string, workspace?: string): string {
  const ws = (workspace || getCurrentWorkspaceName()).trim().toLowerCase().replace(/\s+/g, '_');
  return `${baseKey}::${ws}`;
}

const DEFAULT_VISUALS = [
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&h=1000&fit=crop',
  'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&h=1000&fit=crop',
  'https://images.unsplash.com/photo-1618172193763-c511deb635ca?w=600&h=1000&fit=crop',
  'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=600&h=1000&fit=crop',
];

/**
 * Découpe un texte long en segments d'environ 15 secondes (~210 caractères max),
 * en respectant au maximum la fin des phrases.
 */
export function splitTextInto15sSegments(rawText: string, maxChars = 210): VoiceSegmentItem[] {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Découpage initial par phrases
  const sentences = cleaned.match(/[^.!?;]+[.!?;]?/g) || [cleaned];
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    const trimmed = current.trim();
    if (trimmed) chunks.push(trimmed);
    current = '';
  };

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length > maxChars) {
      // Phrase très longue : on découpe aux virgules ou espaces
      pushCurrent();
      const words = sentence.split(' ');
      let part = '';
      for (const w of words) {
        if ((part + ' ' + w).trim().length > maxChars) {
          if (part.trim()) chunks.push(part.trim());
          part = w;
        } else {
          part = (part ? part + ' ' : '') + w;
        }
      }
      if (part.trim()) chunks.push(part.trim());
      continue;
    }

    if ((current + ' ' + sentence).trim().length <= maxChars) {
      current = (current ? current + ' ' : '') + sentence;
    } else {
      pushCurrent();
      current = sentence;
    }
  }
  pushCurrent();

  return chunks.map((text, idx) => ({
    id: `seg-${Date.now()}-${idx + 1}`,
    order: idx + 1,
    text,
    confirmed: false,
  }));
}

export function loadVideoStudioScenes(workspace?: string): StudioAudioScene[] {
  try {
    const raw = localStorage.getItem(getScopedKey(VIDEO_SCENES_STORAGE_KEY, workspace));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveVideoStudioScenes(
  scenes: StudioAudioScene[],
  workspace?: string,
  silent: boolean = false
): void {
  const key = getScopedKey(VIDEO_SCENES_STORAGE_KEY, workspace);
  try {
    localStorage.setItem(key, JSON.stringify(scenes));
  } catch {
    // Si le quota localStorage (5 Mo) est dépassé, on allège les dataURLs (IndexedDB garde les blobs)
    try {
      const compact = scenes.map((sc) => ({
        ...sc,
        audioUrl: sc.audioUrl?.startsWith('data:') && sc.audioMediaId ? '' : sc.audioUrl,
        visualUrl: sc.visualUrl?.startsWith('data:') && sc.visualMediaId ? '' : sc.visualUrl,
      }));
      localStorage.setItem(key, JSON.stringify(compact));
    } catch {}
  }
  if (!silent) {
    window.dispatchEvent(new CustomEvent(STUDIO_UPDATED_EVENT));
  }
}

export function appendAudioSceneToVideoStudio(params: {
  order: number;
  narration: string;
  subtitle?: string;
  audioUrl: string;
  durationSec?: number;
}): StudioAudioScene[] {
  const existing = loadVideoStudioScenes();
  const estSec = params.durationSec || Math.min(15, Math.max(3, Math.round(params.narration.length / 14)));
  const startSec = existing.reduce((acc, s) => acc + (s.durationSec || 15), 0);
  const endSec = startSec + estSec;

  const fmtTime = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const newScene: StudioAudioScene = {
    id: `audio-scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    order: existing.length + 1,
    name: `Segment ${String(existing.length + 1).padStart(2, '0')} — Voix off`,
    duration: `${fmtTime(startSec)} - ${fmtTime(endSec)}`,
    durationSec: estSec,
    narration: params.narration,
    subtitles: (params.subtitle || params.narration.slice(0, 42)).toUpperCase(),
    audioUrl: params.audioUrl,
    visualUrl: DEFAULT_VISUALS[existing.length % DEFAULT_VISUALS.length],
    transition: 'Coupe franche',
    createdAt: new Date().toISOString(),
  };

  const updated = [...existing, newScene];
  saveVideoStudioScenes(updated);
  return updated;
}

export function saveVoiceQueue(queue: VoiceSegmentItem[], activeIndex: number, workspace?: string): void {
  try {
    localStorage.setItem(
      getScopedKey(VOICE_QUEUE_STORAGE_KEY, workspace),
      JSON.stringify({ queue, activeIndex })
    );
  } catch {}
}

export function loadVoiceQueue(workspace?: string): { queue: VoiceSegmentItem[]; activeIndex: number } {
  try {
    const raw = localStorage.getItem(getScopedKey(VOICE_QUEUE_STORAGE_KEY, workspace));
    if (!raw) return { queue: [], activeIndex: 0 };
    const parsed = JSON.parse(raw);
    return {
      queue: Array.isArray(parsed.queue) ? parsed.queue : [],
      activeIndex: typeof parsed.activeIndex === 'number' ? parsed.activeIndex : 0,
    };
  } catch {
    return { queue: [], activeIndex: 0 };
  }
}

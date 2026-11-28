// Carries a finished scan (photo + result) from /scan to /advisor inside the same tab.
// sessionStorage keeps the photo out of the URL and is wiped when the tab closes.

const STORAGE_KEY = 'agritech-scan-handoff';
const MAX_SIDE = 1024;
const MAX_AGE_MS = 30 * 60 * 1000;

export interface ScanHandoff {
  diagnosisId: string | null;
  mode: 'cloud' | 'offline';
  crop: string;
  condition: string;
  confidence: number;
  isHealthy: boolean;
  imageDataUrl: string | null;
  fileName: string;
  savedAt: number;
}

async function toJpegDataUrl(src: string): Promise<string | null> {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  }
}

export async function saveScanHandoff(
  data: Omit<ScanHandoff, 'imageDataUrl' | 'savedAt'>,
  imageSrc: string | null
): Promise<void> {
  const imageDataUrl = imageSrc ? await toJpegDataUrl(imageSrc) : null;
  const payload: ScanHandoff = { ...data, imageDataUrl, savedAt: Date.now() };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage full or blocked: still hand over the diagnosis, just without the photo
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...payload, imageDataUrl: null }));
    } catch {
      // Ignore
    }
  }
}

/**
 * Reads the pending handoff without removing it: the advisor may mount more than once
 * (Suspense, cached routes), so it is cleared explicitly once used via clearScanHandoff().
 */
export function peekScanHandoff(): ScanHandoff | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScanHandoff;
    if (
      typeof parsed.crop !== 'string' ||
      typeof parsed.condition !== 'string' ||
      typeof parsed.confidence !== 'number' ||
      Date.now() - (parsed.savedAt ?? 0) > MAX_AGE_MS
    ) {
      clearScanHandoff();
      return null;
    }
    if (parsed.imageDataUrl && !parsed.imageDataUrl.startsWith('data:image/jpeg;base64,')) {
      parsed.imageDataUrl = null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearScanHandoff(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function handoffImageFile(handoff: ScanHandoff): Promise<File | null> {
  if (!handoff.imageDataUrl) return null;
  const blob = await (await fetch(handoff.imageDataUrl)).blob();
  const base = handoff.fileName.replace(/\.[^.]+$/, '').slice(0, 80) || 'scan';
  return new File([blob], `${base}.jpg`, { type: 'image/jpeg' });
}

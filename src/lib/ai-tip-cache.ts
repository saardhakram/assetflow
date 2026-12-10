import 'server-only';
import { generateAssetAttentionTip } from '@/lib/gemini';

interface CacheEntry {
  tip: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const tipCache = new Map<string, CacheEntry>();

export async function getCachedTopFlaggedTip(input: {
  assetId: string;
  assetTag: string;
  assetName: string;
  reason: string;
}): Promise<string | null> {
  const key = `${input.assetId}:${input.reason}`;
  const now = Date.now();
  const cached = tipCache.get(key);

  if (cached && cached.expiresAt > now) {
    return cached.tip;
  }

  const tip = await generateAssetAttentionTip({
    assetTag: input.assetTag,
    assetName: input.assetName,
    reason: input.reason,
  });

  if (tip) {
    tipCache.set(key, { tip, expiresAt: now + CACHE_TTL_MS });
  }

  return tip;
}

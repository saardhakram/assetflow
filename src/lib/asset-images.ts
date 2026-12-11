/**
 * Resolves the display image URL for an asset.
 * Uses the uploaded `image_url` when present, falling back to a category-matched
 * stock photograph in `/public/images/categories/`.
 */
export function getCategoryFallbackImage(
  categoryName: string | null | undefined
): string | null {
  const lower = (categoryName ?? '').toLowerCase();
  if (!lower) return null;

  if (lower.includes('laptop') || lower.includes('workstation')) {
    return '/images/categories/laptop.webp';
  }
  if (lower.includes('monitor') || lower.includes('display')) {
    return '/images/categories/monitor.webp';
  }
  if (
    lower.includes('mobile') ||
    lower.includes('phone') ||
    lower.includes('tablet')
  ) {
    return '/images/categories/smartphone.webp';
  }
  if (
    lower.includes('network') ||
    lower.includes('switch') ||
    lower.includes('router')
  ) {
    return '/images/categories/network-switch.webp';
  }
  if (
    lower.includes('furniture') ||
    lower.includes('chair') ||
    lower.includes('desk')
  ) {
    return '/images/categories/office-chair.webp';
  }
  if (
    lower.includes('audio') ||
    lower.includes('headset') ||
    lower.includes('headphone') ||
    lower.includes('peripheral')
  ) {
    return '/images/categories/headset.webp';
  }

  return null;
}

export function resolveAssetImageUrl(
  imageUrl: string | null | undefined,
  categoryName: string | null | undefined
): string | null {
  if (imageUrl && imageUrl.trim().length > 0) {
    return imageUrl;
  }
  return getCategoryFallbackImage(categoryName);
}

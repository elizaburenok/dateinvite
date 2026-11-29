import type { PlaceWithCandidates } from '@invite/shared';

/** PhotoStore keeps the original beside every generated halftone file. */
export function originalPhotoUrl(url: string): string {
  return url.replace(
    /^(\/media\/|https?:\/\/[^/]+\/media\/)([a-f0-9]{24,64}\.(?:jpg|jpeg|png|webp))\.halftone-[a-f0-9]{16}\.png(?=[?#]|$)/,
    '$1$2',
  );
}

export function homePhotos(places: Pick<PlaceWithCandidates, 'photo_url' | 'photos'>[]): string[] {
  return [...new Set(places.flatMap(place => [place.photo_url, ...place.photos])
    .filter((url): url is string => Boolean(url)).map(originalPhotoUrl))];
}

/** The shared envelope scene is the default; earlier entrances remain available by URL. */
export type Entry = 'scene' | 'card' | 'pile' | 'envelope';

export function entryFromLocation(search = window.location.search): Entry {
  const entry = new URLSearchParams(search).get('entry');
  return entry === 'envelope' || entry === 'pile' || entry === 'card' ? entry : 'scene';
}

import { getCollection, type CollectionEntry } from 'astro:content';
import appData from '../data/apps.json';

export const isPrivateDraft = import.meta.env.SITE_MODE === 'private';
export const includeCompany = import.meta.env.SITE_MODE !== 'personal';
export type Post = CollectionEntry<'stories' | 'articles' | 'library'>;

function newestFirst(a: Post, b: Post) {
  return (b.data.date?.valueOf() ?? 0) - (a.data.date?.valueOf() ?? 0) || a.data.title.localeCompare(b.data.title);
}
export async function entries<C extends Post['collection']>(collection: C) {
  const result = await getCollection(collection);
  return result
    .filter((entry) => isPrivateDraft || (!entry.data.draft && !entry.data.placeholder))
    .sort(newestFirst) as CollectionEntry<C>[];
}
export async function writing() {
  const all = await Promise.all([entries('stories'), entries('articles'), entries('library')]);
  return all.flat().filter(entry => !entry.data.placeholder).sort(newestFirst);
}
export const apps = appData.filter((app) => includeCompany && (isPrivateDraft || !app.placeholder));
export function formatDate(date?: Date) {
  return date?.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

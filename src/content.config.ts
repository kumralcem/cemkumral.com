import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const common = {
  title: z.string(),
  description: z.string(),
  date: z.coerce.date().optional(),
  draft: z.boolean().default(true),
  placeholder: z.boolean().default(false),
  artwork: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*-(?:[ab]|line)$/).optional(),
};
const stories = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/stories' }),
  schema: z.object(common),
});
const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object(common),
});
const library = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/library' }),
  schema: z.object({
    ...common,
    bookAuthor: z.string(),
    genre: z.string().optional(),
    verdict: z.string().optional(),
    published: z.number().int().optional(),
    read: z.number().int().optional(),
    passages: z.array(z.string().min(1)).min(1).optional(),
    spoilers: z.boolean().default(false),
  }),
});
export const collections = { stories, articles, library };

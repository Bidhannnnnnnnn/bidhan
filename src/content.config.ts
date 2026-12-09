import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Each project is one Markdown file in src/content/projects/
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    tech: z.array(z.string()).default([]),
    link: z.string().optional(),
    repo: z.string().optional(),
    order: z.number().default(99), // lower = shown first
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects };

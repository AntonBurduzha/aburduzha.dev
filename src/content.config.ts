import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { githubActivityLoader } from '~/loaders/github-activity';

const postsCollection = defineCollection({
  loader: glob({ pattern: ['**/*.md', '**/*.mdx'], base: './src/content/posts' }),
  schema: () =>
    z.object({
      title: z.string(),
      published: z.coerce.date(),
      draft: z.boolean().optional().default(false),
      description: z.string().optional(),
      author: z.string().optional(),
      tags: z.array(z.string()).optional().default([]),
    }),
});

const homeCollection = defineCollection({
  loader: glob({ pattern: ['home.md', 'home.mdx'], base: './src/content' }),
  schema: ({ image }) =>
    z.object({
      avatarImage: z
        .object({
          src: image(),
          alt: z.string().optional().default('My avatar'),
        })
        .optional(),
      tagline: z.string().optional(),
    }),
});

const projectsCollection = defineCollection({
  loader: glob({ pattern: ['**/*.md'], base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // Shown before the period, e.g. 'Side project', 'VS Code extension'
      kind: z.string(),
      // Free text, e.g. '2026 – now', 'Merged Nov 2026'
      period: z.string(),
      description: z.string(),
      // Where the title links to
      url: z.string().url(),
      // Lower comes first
      order: z.number(),
      stack: z.array(z.string()).optional().default([]),
      links: z
        .array(z.object({ label: z.string(), url: z.string().url() }))
        .optional()
        .default([]),
      image: z.object({ src: image(), alt: z.string() }).optional(),
      draft: z.boolean().optional().default(false),
    }),
});

// Last 12 months of GitHub contributions, fetched at build time (see DEPLOY.md: daily rebuild).
const activityCollection = defineCollection({
  loader: githubActivityLoader({ username: 'AntonBurduzha' }),
});

export const collections = {
  posts: postsCollection,
  home: homeCollection,
  projects: projectsCollection,
  activity: activityCollection,
};

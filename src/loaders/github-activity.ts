import type { Loader } from 'astro/loaders';
import { z } from 'astro:content';
import type { GitHubActivityApiResponse } from '~/types';

const ATTEMPTS = 3;
const RETRY_DELAY_MS = 2000;

export const activitySchema = z.object({
  total: z.number(),
  contributions: z.array(
    z.object({
      date: z.string(),
      count: z.number(),
      level: z.union([
        z.literal(0),
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
      ]),
    }),
  ),
});

async function fetchLastYear(username: string): Promise<GitHubActivityApiResponse> {
  const response = await fetch(
    `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
  );
  const data = (await response.json()) as GitHubActivityApiResponse;
  if (!response.ok || data.contributions.length === 0) {
    throw new Error(`HTTP ${response.status}: ${data.error ?? 'no contributions'}`);
  }
  return data;
}

/**
 * Fetches the last 12 months of GitHub contributions at build time.
 * The site is rebuilt daily by `workers/daily-rebuild`, which keeps the data fresh.
 * If the API is down, the previously stored entry is kept (if any) and the build goes on.
 */
export function githubActivityLoader({ username }: { username: string }): Loader {
  return {
    name: 'github-activity',
    schema: activitySchema,
    load: async ({ store, logger, parseData }) => {
      for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
        try {
          const response = await fetchLastYear(username);
          const data = await parseData({
            id: username,
            data: {
              total: response.total.lastYear ?? 0,
              contributions: response.contributions,
            },
          });
          store.clear();
          store.set({ id: username, data });
          logger.info(`Loaded ${response.contributions.length} days for ${username}`);
          return;
        } catch (error) {
          logger.warn(
            `Attempt ${attempt}/${ATTEMPTS} failed: ${(error as Error).message}`,
          );
          if (attempt < ATTEMPTS) {
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
          }
        }
      }
      logger.warn(
        store.has(username)
          ? 'Keeping previously loaded activity.'
          : 'No activity data: the calendar will be hidden.',
      );
    },
  };
}

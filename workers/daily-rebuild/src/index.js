/**
 * Triggers a Cloudflare Pages rebuild of aburduzha.dev on a cron schedule.
 * The Deploy Hook URL lives in the DEPLOY_HOOK_URL secret (see DEPLOY.md).
 */
export default {
  /** @param {unknown} _controller @param {{ DEPLOY_HOOK_URL?: string }} env */
  async scheduled(_controller, env) {
    if (!env.DEPLOY_HOOK_URL) throw new Error('DEPLOY_HOOK_URL secret is not set');

    const response = await fetch(env.DEPLOY_HOOK_URL, { method: 'POST' });
    if (!response.ok) {
      // Throwing marks the cron run as failed in the Worker's logs.
      throw new Error(`Deploy hook failed: ${response.status} ${await response.text()}`);
    }
    console.log('Pages rebuild triggered', await response.text());
  },
};

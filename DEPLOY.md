# Deploying aburduzha.dev to Cloudflare Pages

The site is fully static (Astro build + Pagefind index), so it goes on Cloudflare Pages
with Git integration. No adapter, Wrangler config or Functions are needed.

| Setting                | Value                                  |
| ---------------------- | -------------------------------------- |
| Repository             | `AntonBurduzha/aburduzha.dev`          |
| Production branch      | `main`                                 |
| Framework preset       | Astro                                  |
| Build command          | `npm run build` (also runs `pagefind`) |
| Build output directory | `dist`                                 |
| Node version           | 22 (pinned in `.node-version`)         |
| Site URL in code       | `site` in `src/site.config.ts`         |

## 1. Put the domain on Cloudflare

An apex domain (`aburduzha.dev`, not `www.`) only works on Pages if it is a zone
in the same Cloudflare account as the Pages project.

- **Bought through Cloudflare Registrar:** the zone already exists. Skip to step 2.
- **Bought somewhere else (Namecheap, Porkbun, Google/Squarespace, ...):**
  1. Cloudflare dashboard → **Add a domain** → enter `aburduzha.dev` → Free plan.
  2. Delete any parking/default records Cloudflare imports from the registrar
     (A/CNAME on `@` and `www`). Pages will add the records it needs.
  3. Cloudflare shows two nameservers (`xxx.ns.cloudflare.com`). At your registrar,
     replace the domain's nameservers with those two.
  4. Turn off DNSSEC at the registrar before switching, if it was on. You can enable
     it again later from Cloudflare (DNS → Settings → DNSSEC).
  5. Wait until the zone status is **Active** (minutes to a few hours). Cloudflare
     emails you when it is.

## 2. Create the Pages project

1. Dashboard → **Workers & Pages** → **Create application** → **Pages** tab →
   **Import an existing Git repository**.
   (If the dashboard puts you in the Workers flow, use the "Looking to deploy Pages?
   Get started" link.)
2. Connect GitHub if prompted and pick `AntonBurduzha/aburduzha.dev`.
3. **Project name:** `aburduzha` (this becomes `aburduzha.pages.dev`; any free name works).
4. **Production branch:** `main`.
5. **Build settings:** preset **Astro**, then make sure the fields read:
   - Build command: `npm run build`
   - Build output directory: `dist`
6. No environment variables are required. Node 22 comes from `.node-version`.
   (If you ever need to override it, set `NODE_VERSION` under
   Settings → Variables and Secrets.)
7. **Save and Deploy.** The first build takes about 1–2 minutes. Check the log ends with
   the Pagefind summary (`Indexed N pages`) and the deploy succeeds.
8. Open `https://<project>.pages.dev` and check that home, a post, search and `/rss.xml` work.

> Already have an older Pages project for this repo (e.g. `aburduzha-io`)? You can reuse
> it instead of creating a new one: open it and continue with step 3 below. Only one
> project should build from this repo, so delete or disconnect the other.

## 3. Attach the custom domain

1. Pages project → **Custom domains** → **Set up a custom domain** → `aburduzha.dev` →
   **Continue** → **Activate domain**.
   Cloudflare creates a proxied CNAME `aburduzha.dev → <project>.pages.dev` itself.
2. Wait for the status to change from _Initializing_ to **Active**, which means the
   SSL certificate has been issued (usually a few minutes).

`.dev` is on the HSTS preload list, so browsers only ever load it over HTTPS. Until the
certificate is active the site won't open at all. That's expected; wait for **Active**.

## 4. Redirect `www.aburduzha.dev` → `aburduzha.dev`

1. Pages project → **Custom domains** → add `www.aburduzha.dev` too (same flow). This
   creates the DNS record and a certificate for `www`.
2. Zone `aburduzha.dev` → **Rules** → **Redirect Rules** → **Create rule** →
   template **Redirect from WWW to Root**, or set it up manually:
   - When: Hostname equals `www.aburduzha.dev`
   - Then: Dynamic redirect, expression
     `concat("https://aburduzha.dev", http.request.uri.path)`,
     status **301**, **Preserve query string** on.
3. Check: `curl -sI https://www.aburduzha.dev/posts` should return `301` with
   `location: https://aburduzha.dev/posts`.

## 5. Recommended zone settings

Under the `aburduzha.dev` zone:

- **SSL/TLS → Overview:** mode **Full (strict)**.
- **SSL/TLS → Edge Certificates:** **Always Use HTTPS** on.

## 6. (Optional) Restrict `*.pages.dev`

The canonical URL, sitemap, RSS and `og:image` all point to `https://aburduzha.dev`
(from `site` in `src/site.config.ts`), so the `pages.dev` copy won't compete in search.
If you also want it to stop serving the site, add a Redirect Rule on the account
(Bulk Redirects) from `<project>.pages.dev` to `https://aburduzha.dev`.

## 7. (Optional) Redirect the old domain

If `chilledcowfan.io` is still a zone in your account, keep old links working with a
Redirect Rule on that zone:

- When: Hostname is in `chilledcowfan.io`, `www.chilledcowfan.io`
- Then: `concat("https://aburduzha.dev", http.request.uri.path)`, **301**, preserve query string.

The zone needs a proxied DNS record for each hostname so the rule can run. If none
exists, add `AAAA @ 100::` and `AAAA www 100::` (proxied).

## 8. Daily rebuild (keeps the Activity calendar fresh)

The GitHub activity calendar is fetched at build time by the `activity` collection
loader (`src/loaders/github-activity.ts`), so the site has to be rebuilt every day.
A small Worker in `workers/daily-rebuild/` does that on a cron (00:15 UTC).

1. Workers & Pages → Pages project **`aburduzha-dev`** (its URL contains
   `/pages/view/aburduzha-dev`, not `/workers/services/`) → **Settings** tab → **Build**
   section → scroll past Build configuration / Branch control / Build watch paths to
   **Deploy hooks** → **Add deploy hook** (or **+**): name `daily-rebuild`, branch `main`.
   Copy the URL (treat it as a secret: anyone with it can trigger builds).
   Deploy hooks only exist on Git-connected projects; a Direct Upload project has none.
2. Deploy the Worker and store the hook URL as its secret:
   ```bash
   cd workers/daily-rebuild
   npx wrangler@4 login                          # once
   npx wrangler@4 deploy
   npx wrangler@4 secret put DEPLOY_HOOK_URL     # paste the hook URL
   ```
3. Check it: Workers & Pages → `aburduzha-daily-rebuild` → **Settings** → **Trigger
   Events** shows the cron. After the next run, the Pages project lists a new deployment
   triggered by the deploy hook. Logs are under the Worker's **Observability** tab.

If the GitHub contributions API is down during a build, the loader retries 3 times and
then builds without the calendar (or with the last cached data, if the build cache has
it). The next daily build brings it back.

To change the time, edit `triggers.crons` in `workers/daily-rebuild/wrangler.jsonc`
and run `npx wrangler@4 deploy` again.

## Day-to-day

- Push to `main` → production deploy to `aburduzha.dev`.
- Push any other branch or open a PR → preview deploy at
  `<branch>.<project>.pages.dev`, linked in the PR checks.
- Roll back: Pages project → **Deployments** → pick an older one → **Rollback to this deployment**.

## Final check after go-live

```bash
curl -sI https://aburduzha.dev | head -1                  # HTTP/2 200
curl -s https://aburduzha.dev/robots.txt                  # Sitemap: https://aburduzha.dev/sitemap-index.xml
curl -s https://aburduzha.dev | grep -o 'og:image" content="[^"]*'   # .../og.png on aburduzha.dev
```

Then paste the URL into a link-preview checker (or a LinkedIn/X post draft) to confirm the
OG card shows `aburduzha.dev`.

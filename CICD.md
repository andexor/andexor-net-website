# CI/CD and preview

The pipeline is `.github/workflows/ci.yml` (spec `specs/097-ci-cd-preview-deploy/`). It is the same design as
`andexor-net-website-contact-us`: one Worker, Worker Previews, GitHub Actions, no Workers Builds.

```
Pull request  -> build -> preview (ci-<run>-andexor-net-website.andexor.workers.dev) -> smoke test -> delete preview -> required check
Merge to main -> build -> preview -> smoke test -> deploy the same build to andexor.net -> smoke test -> delete preview
```

- Job `Preview and smoke test`: `npm ci`, lint, unit tests, build, upload `out/` as an artifact, `wrangler preview
  --name preview`, then `.github/scripts/check-site.sh` on the preview URL.
- Job `Deploy to production`: only on a push to `main`, after the preview job passed. It downloads the same `out/` and
  runs `wrangler deploy` (no rebuild), then runs `check-site.sh https://andexor.net`.
- Every run makes its own preview (`ci-<run id>-<attempt>`) and deletes it when done (a run that deploys production,
  only after production is live; `.github/scripts/delete-preview.sh` fails the job if it cannot), so no preview
  stays on the public internet and runs never share one. The Contact Us form on a preview page sends to the contact
  service's preview (`contactServiceUrl`, spec 097 FR-007); the pipeline never sends the form.
- **Started by hand** (Actions tab, `CI`, Run workflow, or `gh workflow run CI`): a run on `main` does everything a
  push does, including the production deploy; a run on another branch only builds, previews, and smoke tests. Use it
  when GitHub misses a push event (no `CI` run appears for a merge).
- `deploy.sh` still works for a manual deploy.

CI uses Node 26 and its npm 12, the same as local runs. `npm ci` fails on npm 10 (Node 22) with "Missing: minimatch from lock file", and `@lizenz/checker` needs Node 24 or later.

## Manual steps (one time)

1. **Cloudflare API token** (account API token, limited to this account): Account > Workers Scripts > Edit (an editor
   role is not enough: it can create a preview but not delete it), and
   Zone > Workers Routes > Edit limited to the `andexor.net` zone (deploy re-applies the custom domain route). Set an
   expiry. No IP filtering (runner addresses change).
2. **Secrets** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `FONTAWESOME_PACKAGE_TOKEN` (the token in your local
   `.npmrc`; the Font Awesome packages come from a private registry, and each job writes an `.npmrc` from this secret), in both the Actions list and the Dependabot list
   (Settings > Secrets and variables). Dependabot pull requests read only the Dependabot list.
   `gh secret set NAME` and `gh secret set NAME --app dependabot`.
3. **Turn on preview URLs once**: `npx wrangler triggers deploy`. It applies `preview_urls` to the Worker and uploads
   no code. Check with `cf workers get andexor-net-website` (`subdomain.previews_enabled` is true).
4. **Workers Builds must not be connected** to this Worker, or every push deploys twice. It is not connected now
   (`cf builds triggers list --external-script-id <Worker tag>` returns `[]`; the tag is `id` in
   `cf workers get andexor-net-website`). Check again if the Worker is ever linked to the repository.
5. **Ruleset on `main`**: add the required status check `Preview and smoke test` (GitHub Actions app). The check name
   only appears in the picker after the workflow has run once, so do this after the first pull request run.

## Useful commands

- Delete a leftover preview: `npx wrangler preview delete --name ci-<run id>-<attempt>`.
- Smoke test by hand: `.github/scripts/check-site.sh https://andexor.net`.
- Roll back production: `npx wrangler rollback`, or revert the pull request and merge.

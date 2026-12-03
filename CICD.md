# CI/CD and preview

The pipeline is `.github/workflows/ci.yml` (spec `specs/097-ci-cd-preview-deploy/`). It is the same design as
`andexor-net-website-contact-us`: one Worker, Worker Previews, GitHub Actions, no Workers Builds.

```
Pull request  -> build -> preview pr-<number> -> smoke test -> required check; the preview stays and is linked in a comment
Merge to main -> build -> preview ci-<run> -> smoke test -> deploy the same build to andexor.net -> smoke test
              -> delete pr-<number> and ci-<run>
Closed without merging -> delete pr-<number>
```

- Job `Preview and smoke test`: `npm ci`, lint, unit tests, build, upload `out/` as an artifact, `wrangler preview`,
  then `.github/scripts/check-site.sh` on the preview URL
  (`https://<preview name>-andexor-net-website.andexor.workers.dev`).
- A pull request has one preview, `pr-<number>`, updated on every push. It is public (noindexed) while the pull request
  is open.
- Job `Deploy to production`: after the preview job passed, on `main` only. It downloads the same `out/`, runs
  `wrangler deploy` (no rebuild) and `check-site.sh https://andexor.net`. After a good deploy,
  `cleanup-previews.sh` deletes every `pr-<number>` preview whose merge is now live, or whose pull request was closed
  unmerged, so anything missed earlier is made up. A failed deploy keeps the pull request's preview.
- `preview-close.yml` deletes the preview of a pull request closed without merging.
- A delete that fails makes the job fail. The Contact Us form on a preview page sends to the contact service's preview
  (spec 097 FR-007); the pipeline never sends the form.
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

- Delete a leftover preview: `npx wrangler preview delete --name <preview name>`.
- Smoke test by hand: `.github/scripts/check-site.sh https://andexor.net`.
- Roll back production: `npx wrangler rollback`, or revert the pull request and merge.

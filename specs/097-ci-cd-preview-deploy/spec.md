# Feature Specification: CI/CD pipeline with preview and automatic production deploy

**Feature Branch**: `128-ci-cd-pipeline`
**Issue**: #128
**Status**: Draft

## User story

As the site owner, I want a merge to `main` to deploy the site to Cloudflare by itself, after a preview of the same
build has been deployed and smoke tested, so that production never depends on me remembering to run `deploy.sh` and
a bad build never reaches `andexor.net`.

## Requirements

- **FR-001**: A pull request runs the job `Preview and smoke test`: install (`npm ci`), lint, unit tests, build,
  deploy to the Worker Preview named `preview`, and smoke test the preview URL.
- **FR-002**: A push to `main` runs the same job, and only if it passes, the job `Deploy to production` deploys the
  `out/` directory the first job built (passed as a workflow artifact, never rebuilt) with `wrangler deploy`, then
  smoke tests `https://andexor.net`.
- **FR-008**: The workflow can be started by hand (`workflow_dispatch`, issue 132). A manual run on `main` does what a
  push does, including the production deploy; on any other branch the production job is skipped. This makes up a push
  event that GitHub missed.
- **FR-003**: Previews are Worker Previews of the one Worker `andexor-net-website` (`preview_urls` and an empty
  `previews` block in `wrangler.jsonc`), at `https://<name>-andexor-net-website.andexor.workers.dev`. Every run is smoke
  tested on its own, `ci-<run id>-<attempt>`, and deletes it when done. A pull request run then publishes its build to
  the shared preview, `preview`, and links it in a comment (issue 136). Its address is fixed so the contact service can
  allow it; it shows whichever pull request published last. A preview is public, has no custom domain, and Cloudflare
  sends `X-Robots-Tag: noindex` for it. Cookiebot does not work there; it is tested on `localhost`.
- **FR-009**: The shared preview is deleted only when nothing needs it: after a good production deploy whose commit
  includes the one it holds (`preview-commit.txt`), or when that commit belongs only to pull requests closed unmerged.
  A failed read or delete fails the job.
- **FR-007**: A page served from a `*.workers.dev` host sends the Contact Us form to the contact service's preview
  (`https://preview-andexor-net-website-contact-us.andexor.workers.dev/api/contact`), never to production. Every other
  host (`andexor.net`, `localhost`) sends to `https://andexor.net/api/contact`. The choice is made when the form is
  sent, from `window.location.hostname` (`contactServiceUrl` in `src/lib/contact-service.ts`), because the same files
  are deployed to both. A unit test fails if a preview host maps to the production address. The pipeline's smoke test
  does not send the form.
- **FR-004**: The smoke test (`.github/scripts/check-site.sh`) sends only GET requests, each with a cache-busting
  query. It checks the home page, every page in `content/`, every served file in `public/` (including `.well-known/`),
  `robots.txt`, and `sitemap.xml` for 200, every rule in `public/_redirects` for its status, every header line of every
  rule in `public/_headers` on one real file the rule matches (read from the file, so a header added there is checked
  with no edit to the script; `! Name` must be absent; a rule matching no file is a warning), and an unknown path for
  404. The lists come from the repository, not from `out/`, so a file lost in the build or the artifact is a failure
  (issue #140: `upload-artifact` dropped `.well-known/` and production served 404 for it for days). It never posts to
  the Contact Us service. Before the production deploy, `.github/scripts/check-build.sh` fails if any of those files is
  missing from the downloaded `out/`, and the artifact is uploaded with `include-hidden-files: true`.
- **FR-005**: `Preview and smoke test` is a required status check in the `main` ruleset. Dependabot pull requests run
  it too, so the two secrets exist in the Dependabot list as well.
- **FR-006**: `deploy.sh` stays for a manual deploy. The pipeline does not use it, because it runs `npm run sitemap`
  and a build of its own.

## Design for failure

| Question | Answer |
|---|---|
| Two runs at once (two merges, a PR and a merge)? | Smoke tests use a preview per run, so no run tests another's build. Two pull requests publishing the shared preview: the last one wins, by design. A preview published between the cleanup's read and its delete is deleted too; re-running that CI brings it back. |
| A run stops halfway? | Nothing is half-deployed: `wrangler deploy` is one atomic upload of a new version. A stopped run before the deploy step leaves production on the old version. A failed production smoke test leaves the new version live; the log names the URL and status, and the fix is a revert PR or `deploy.sh` from a good commit. |
| Cloudflare API briefly down? | Deploy steps are tried 3 times, 20 seconds apart (`retry.sh`). Both are safe to repeat. |
| New deploy not answering yet? | The smoke test tries 10 times, 3 seconds apart, and prints every bad status and the headers that say who answered. |
| GitHub misses the push event? | No run appears for the merge and production stays on the old version. Start `CI` by hand on `main` (FR-008). A manual run on any other branch cannot deploy. |
| Bad input? | There is no input. A secret missing or wrong fails the deploy step with Cloudflare's message. No secret is printed. |
| Preview differs from production? | The production job deploys the same `out/` files, so they are byte for byte what was tested. |
| Cancelled run or missed event leaves a preview? | The next good production deploy deletes the shared preview if its change is live or abandoned. A leftover `ci-` preview is deleted by hand. |
| Delete or overwrite? | Overwritten: the shared preview, by each pull request run. Deleted: a run's own `ci-` preview, and the shared preview under FR-009. Each can be made again from its commit. |
| Workers Builds also on? | Every push would deploy twice, so it must stay disconnected. It is not connected today (`CICD.md`, step 4). |

## Manual steps (cannot be done in code)

Listed in `CICD.md`: the Cloudflare API token, the two secrets (Actions and Dependabot lists), turning on preview URLs
once (`npx wrangler triggers deploy`), checking that Workers Builds is not connected, and adding the required check to the ruleset.
The contact service repository's preview only accepts the origins in its `previews.vars.ALLOWED_ORIGINS`, so a form
sent by hand from a CI preview is refused by CORS; the pipeline never sends one.

## Out of scope

The Playwright e2e tests do not run in the pipeline (they need browsers and a built local server). Add them as a
separate job when wanted.

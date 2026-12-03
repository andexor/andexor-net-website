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
- **FR-003**: The preview is a Worker Preview of the one Worker `andexor-net-website` (`preview_urls` and an empty
  `previews` block in `wrangler.jsonc`), at `https://<name>-andexor-net-website.andexor.workers.dev`. A pull request has
  one, `pr-<number>`, updated on every push and linked in a comment (issue 136). Any other run makes its own,
  `ci-<run id>-<attempt>`, and deletes it when done. A preview is public, has no custom domain, and Cloudflare sends
  `X-Robots-Tag: noindex` for it. The site is static and holds no data, so preview and production share none.
- **FR-009**: A pull request's preview is deleted only after its merge is live: after a good production deploy and
  smoke test, every `pr-<number>` whose merge commit is in the deployed commit, or whose pull request is closed
  unmerged, is deleted. Closing a pull request unmerged also deletes it at once. A failed list or delete fails the job.
- **FR-007**: A page served from a `*.workers.dev` host sends the Contact Us form to the contact service's preview
  (`https://preview-andexor-net-website-contact-us.andexor.workers.dev/api/contact`), never to production. Every other
  host (`andexor.net`, `localhost`) sends to `https://andexor.net/api/contact`. The choice is made when the form is
  sent, from `window.location.hostname` (`contactServiceUrl` in `src/lib/contact-service.ts`), because the same files
  are deployed to both. A unit test fails if a preview host maps to the production address. The pipeline's smoke test
  does not send the form.
- **FR-004**: The smoke test (`.github/scripts/check-site.sh`) sends only GET requests: the home page and one content
  page answer 200 with HTML, and an unknown path answers 404. It never posts to the Contact Us service.
- **FR-005**: `Preview and smoke test` is a required status check in the `main` ruleset. Dependabot pull requests run
  it too, so the two secrets exist in the Dependabot list as well.
- **FR-006**: `deploy.sh` stays for a manual deploy. The pipeline does not use it, because it runs `npm run sitemap`
  and a build of its own.

## Design for failure

| Question | Answer |
|---|---|
| Two runs at once (two merges, a PR and a merge)? | Runs of different pull requests and of `main` use different preview names. A newer pull request run cancels an older one for the same PR and overwrites its preview. A merge not yet in the deployed commit keeps its preview. Closing a PR cancels its run before deleting. |
| A run stops halfway? | Nothing is half-deployed: `wrangler deploy` is one atomic upload of a new version. A stopped run before the deploy step leaves production on the old version. A failed production smoke test leaves the new version live; the log names the URL and status, and the fix is a revert PR or `deploy.sh` from a good commit. |
| Cloudflare API briefly down? | Deploy steps are tried 3 times, 20 seconds apart (`retry.sh`). Both are safe to repeat. |
| New deploy not answering yet? | The smoke test tries 10 times, 3 seconds apart, and prints every bad status and the headers that say who answered. |
| GitHub misses the push event? | No run appears for the merge and production stays on the old version. Start `CI` by hand on `main` (FR-008). A manual run on any other branch cannot deploy. |
| Bad input? | There is no input. A secret missing or wrong fails the deploy step with Cloudflare's message. No secret is printed. |
| Preview differs from production? | The production job deploys the same `out/` files, so they are byte for byte what was tested. |
| Cancelled run or missed event leaves a preview? | The next good production deploy looks at every `pr-<number>` preview and deletes those no longer needed. A leftover `ci-` preview (cancelled between the two jobs) is deleted by hand. |
| Delete or overwrite? | Deleted: a run's own `ci-` preview, and `pr-<number>` previews whose pull request is merged and live or closed unmerged. Each can be made again from its commit. Open pull requests and unrecognized names are never touched. |
| Workers Builds also on? | Every push would deploy twice, so it must stay disconnected. It is not connected today (`CICD.md`, step 4). |

## Manual steps (cannot be done in code)

Listed in `CICD.md`: the Cloudflare API token, the two secrets (Actions and Dependabot lists), turning on preview URLs
once (`npx wrangler triggers deploy`), checking that Workers Builds is not connected, and adding the required check to the ruleset.
The contact service repository's preview only accepts the origins in its `previews.vars.ALLOWED_ORIGINS`, so a form
sent by hand from a CI preview is refused by CORS; the pipeline never sends one.

## Out of scope

The Playwright e2e tests do not run in the pipeline (they need browsers and a built local server). Add them as a
separate job when wanted.

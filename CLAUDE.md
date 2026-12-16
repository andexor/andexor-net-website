# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

This repository is the Andexor Network, Inc. company website: a Next.js static site with a home
page and Contact Us popup (`specs/001-homepage-contact-us/`) and Markdown content pages with a
card layout, currently the Web Development page (`specs/002-content-pages-card-template/`, an
as-built spec written after the fact). Spec Kit (`specify-cli` v1.0.12) scaffolding drives
Spec-Driven Development (SDD).

## Spec-Driven Development workflow

This project is driven by Spec Kit's slash-command workflow rather than ad-hoc coding. Order: constitution,
specify, clarify (before plan unless the user skips it), plan, tasks, analyze and checklist (optional), implement
(or taskstoissues instead), converge. Read `.specify/memory/constitution.md` (currently v3.1.0) before specifying
or planning; it holds the always-dark, no-link-underline, no-#top-link, Markdown-content,
toolchain, license-header, and spec-policy rules.

Feature branches and directories are numbered sequentially (`feature_numbering: sequential` in
`.specify/init-options.json`); helper logic for branch/dir resolution lives in
`.specify/scripts/bash/` (`create-new-feature.sh`, `setup-plan.sh`, `setup-tasks.sh`,
`check-prerequisites.sh`, `resolve-template.sh`, `common.sh`). These scripts locate the repo root
by walking upward for a `.specify/` directory, so Spec Kit commands work from any subdirectory.

Templates for each artifact type (spec, plan, tasks, checklist, constitution) live in
`.specify/templates/`.

## Design System

Follow design/README.md and design/DESIGN.md for all UI. Use the CSS variables in design/tokens. Obey the brand and copy rules in design/README.md.

## Always dark

The site always renders the dark palette, whatever the visitor's OS light/dark setting is. This
is set in `src/styles/tokens/colors.css` (the dark alias values are unconditional, with
`color-scheme: dark`) and deliberately differs from `design/tokens/colors.css`, which follows the
OS setting. Don't add `prefers-color-scheme` light/dark switching back, and keep this override if
the design tokens are re-copied. There is no light theme to design or test.

## No links to #top

Never link to `#top` (or any address whose fragment is `top`, such as `/#top` or `/page#top`),
anywhere. The footer logo and the home page hero logo are plain branding, not links; only the header
logo on content pages links, and it goes to `/`. Do not add a "back to top" link or scroll-to-top
control. `tests/unit/no-top-links.test.ts` fails if any `src/` code or `content/` Markdown links to
`#top`. The `id="top"` on page wrappers is not a link and may stay. If an older spec, contract, or
design document says a logo scrolls to the top, correct it when you find it. Do not ask the owner
again.

## No underline on links

Never underline a link, at rest, on hover, or on focus (`a { text-decoration: underline }`,
`a:hover { text-decoration: underline }`, or similar). Hover underline causes a rendering flicker,
and links look best without underlines, like the footer links. Signal hover with a color change and
keyboard focus with the ring. A link that is not underlined at rest must NEVER gain an underline on
hover, whatever a design-system document, framework default, or example says. If a design-system or
framework stylesheet or document (for example `design/DESIGN.md`, "Hover" paragraph) ships or
describes an underline rule, remove or correct it when you find it. Do not ask the owner again. Every link is `--text-link` (`--blue-300`), with the shared hover `--text-link-hover` (`--blue-200`), on
every page and the footer (spec 080). The Contact Us popup's Privacy and Terms links are the one exception: they stay white
(hover `--blue-200`) because blue-300 looked too low in contrast on the form. `--blue-300` is only 2.02:1 from the body text, so links
inside running text (`.an-prose`, `.an-tile`, the not-found intro; the popup's note links are weight 600 too) also have `font-weight: 600`
as the cue that is not color; that passes the WCAG 2.1 link-versus-text check (axe `link-in-text-block`) and
`--blue-300` alone does not. Do not add a local `--text-link` override or a hard-coded link color. Keep this rule when
adding pages or components.

## Straight quotes only

Never use curly, smart, or typographic quotes, in any file and in any form: not the characters, and not HTML
character references to them. Use only the straight apostrophe (') and the straight double quote ("). This covers
source, content, documentation, specs, tests, commit messages, and everything an AI assistant writes. The one
exception is third-party text the owner has said not to alter, `CODE_OF_CONDUCT.md` and `CODE_OF_CONDUCT.adoc`: leave
those exactly as they are, and they are not checked. The built pages also write apostrophes and quotes as plain
characters (We'll, not the escape React writes); `scripts/format-html.ts` does that. `tests/unit/straight-quotes.test.ts`
fails, naming the file and line, when a curly quote appears. When writing a file, never type a backslash-u escape for
a quote: it can turn into the real character. Use straight quotes, or numeric code points in code. The owner has
asked for this firmly, more than once. Do not ask again.

## Toolchain

The site is built with Next.js using Static Site Generation (SSG, `output: "export"`) — no
server-side rendering, ISR, or API routes. Use Node.js and npm (not Bun or yarn; spec 094) for
package management, running scripts, and the runtime. Packages are installed with `npm ci` from
`package-lock.json`. `npm run build` runs `next build` to produce the static `out/` directory. There is no Docker
(spec 095): the Dockerfile, `.dockerignore`, `build.sh`, and `debug.sh` are gone, and the site is served by Cloudflare.
`server.ts` is a small `node:http` static file server that only the Playwright tests use, run by Node directly with its
own TypeScript support, with no packages. Specs 001 to 093 were written when the toolchain was Bun and the site ran
in Docker, and they keep the commands they used (`bun run X` is `npm run X`, `bunx X` is `npx X`, and the Docker
`./build.sh`, `./run.sh`, and `./debug.sh` are gone; `./run.sh` is now the local preview); they are a record, not
instructions. See
`specs/001-homepage-contact-us/research.md` and `plan.md` for why a static export, `specs/094-node-instead-of-bun/`
for why Node, and `specs/095-remove-docker/` for why not Docker.

The TypeScript scripts in `scripts/` run with `tsx`, always with `--tsconfig tsconfig.scripts.json` (the `npm`
scripts do this). Next.js needs `"jsx": "preserve"` in `tsconfig.json`, and without the scripts' own tsconfig `tsx`
compiles `src/components/JsonLD.tsx` the old way and fails with "React is not defined". Write a script as a CommonJS
module would be loaded: no top-level `await` (end with `main().catch(...)`), no `import.meta.dir` (use
`process.cwd()`, because the `npm` scripts run from the repository root), and no `Bun` globals. `server.ts` is the
exception: it has no imports but `node:` modules, so Node runs it directly (`node server.ts`), and the
`--disable-warning=MODULE_TYPELESS_PACKAGE_JSON` flag only hides Node's notice that the file has no module type.
Do not add `"type": "module"` to `package.json`: `next.config.ts`, `vitest.config.ts`, and several tests use
`__dirname`.

Shell scripts at the repository root run the standard commands: `run.sh` runs `npm update`, rewrites the
license report if the lockfile changed (below), builds the site, and runs `npm run preview`, a local check that serves
`out/` the way Cloudflare will (http://localhost:8787), so new package versions are tried locally before a deploy; `deploy.sh` runs `npm run sitemap` (the `lastmod` dates come
from git, and `content/sitemap.xml` changes, so commit it), then builds and deploys, and never updates packages; and
`setup.sh` adds the FontAwesome packages (edit it and run it to add dependencies).

Production hosting is Cloudflare Workers with static assets: `wrangler.jsonc` names the Worker
(`andexor-net-website`) and points `assets.directory` at `out/`, with no `main` and no Worker code. OpenNext and
vinext are not used and must not be added: the site is a static export, and the readable-output pipeline below depends
on `next build` writing `out/`. `npm run preview` runs `wrangler dev` on the built `out/` (port 8787),
`npm run deploy` builds and runs `wrangler deploy`, and `npm run undeploy` runs `wrangler delete`. The Custom Domain
`andexor.net` is a route in `wrangler.jsonc`: deploy makes Cloudflare create its DNS record and certificate, and delete
removes them, so there is no separate DNS command and no A record to manage. Wrangler is a
dev dependency and runs on Node (installed with nvm, see `setup.md`), as does everything else. Because the project
has a Wrangler configuration file, use Wrangler, not the `cf` CLI, for dev, build, and deploy.

The project is Apache-2.0 (`license` in `package.json`, which is deliberately not marked
`"private"` so tools report the license correctly). No copyleft dependencies: the optional `sharp`
dependency of Next.js (LGPL libvips) is replaced by the empty stub in `stubs/sharp` through
`overrides` in `package.json`. npm resolves a `file:` override relative to the package that asks for `sharp`, not
the repository root, so the stub is also a root dependency (`"sharp": "file:./stubs/sharp"`) and the override is
`"sharp": "$sharp"`. npm 12 blocks dependency
install scripts unless `allowScripts` in `package.json` allows them (`workerd` and `@higgsfield/cli` are allowed,
`esbuild` is denied); add an entry with `npm install-scripts approve <package>` if a new package needs one.
The license report, `reports/license-report.md`, is written only by `run.sh` (spec 096). After `npm update`, `run.sh`
writes it again when the hash of `package-lock.json` is not the one the report records on its second line, so a run
that changes nothing leaves it alone. The report is one dated section for the installed packages (earlier sets are in
git history; do not edit the report by hand or add another script that writes it). `run.sh` stops, leaving the report
unchanged, if a GPL, LGPL, or AGPL license is found. Nothing is excluded from the report. The report is information
for people; it has no tests.

CI/CD (spec 097, `CICD.md`): `.github/workflows/ci.yml` builds each pull request, deploys it to a Worker Preview of the
run's own, and smoke tests it with `.github/scripts/check-site.sh` (GET requests only, never the Contact Us service).
It then publishes the build to the shared preview, `https://preview-andexor-net-website.andexor.workers.dev`, linked in
a comment and kept until its change is live in production or its pull request is closed unmerged. Keep that address
fixed: the contact service's preview allows it by name. Cookiebot does not work there; test it on `localhost`. A push to
`main` repeats the smoke test and then deploys the same `out/` to production with `wrangler deploy`. If a merge starts
no `CI` run (a missed GitHub event), start it by hand with `gh workflow run CI`.
`deploy.sh` is only for a manual deploy. Workers Builds is not connected and must stay that way, or
every push deploys twice.

A script in `.github/scripts/` that lists the pages in `content/` must follow the build's own rules, or the pipeline asks
for a page that does not exist (issues #142 and #151). A folder's `index.md` is the folder's page (`services/web.md`'s
address and `out/services/web.html`, never `/index`), and a page with `draft: true` is not built, so the script skips
it. Source `.github/scripts/content-lib.sh` (`is_draft`) rather than copying the test. Checkers have no tests of their
own (Tests, below), so keep this rule instead.

Playwright e2e tests (`npm run test:e2e`) build the site and serve `out/` with `server.ts`
(production mode), not `next dev`, because dev cannot serve the static-export 404 page. Port 3000
must be free, or Playwright will reuse whatever is listening there.

## Markdown content pages

Pages are authored as Markdown in `content/` (path = route, e.g. `content/company/about-us.md` -> `/company/about-us`)
and rendered to static HTML at build time by the catch-all route `src/app/[...slug]/page.tsx`,
using `src/lib/content.ts` (unified/remark/rehype) and styled by `src/styles/content.css`. The
user adds and edits these files themselves; do not convert them to hand-written `.tsx` pages.
Authoring rules are in `content/README.md`. Content pages are intentionally not linked from the
home page or footer until the user says a page is ready. Every page lives in a section folder (spec 093): service
pages in `content/services/` (served under `/services/`), About Us and the policies in `content/company/` (served under
`/company/`). Nothing sits at the root of `content/` except `README.md` and the crawler files `robots.txt` and
`sitemap.xml`, so never add a page there. A folder's `index.md` would be that section's landing page; none exists, and
until one does `/services` and `/company` redirect to `/` in production. Fonts, images, and logos live in
`public/static/` and are served under `/static/`. A page or file that moves keeps a permanent redirect from its old
address in `public/_redirects` (Cloudflare reads it from `out/`; the local server and the tests do not honor it). The
prefix table is in the constitution, Principle VIII.

## Contact service

The Contact Us form posts each valid submission to the fully-qualified address `https://andexor.net/api/contact`
(spec 087), a web service in a separate repository. `src/lib/contact-service.ts` is the only place that spells the
address out (a page on a `*.workers.dev` preview host sends to the contact service's preview instead, spec 097); the request and answer the two sides agree on are in
`specs/087-contact-form-submit/contracts/contact-service.md`. Only a 200 answer shows "Request received"; anything
else keeps the form, shows a message, and lets the visitor retry. Before the request leaves, the popup waits until
Send is no longer pressed and a frame has been painted, so the visitor sees the button come back up. Tests answer the
address themselves (`stubContactService` in `tests/e2e/fixtures.ts`, promises or a stubbed `fetch` in unit tests) and
must never reach the live service. A send from a local run that is not under test does reach the live service and
creates a real contact request, so use a recognizable name when testing by hand.

## Sizing FontAwesome icons

FontAwesome's stylesheet (imported unmodified in `src/app/layout.tsx`) gives every icon `height: 1em` and
`width: 1.25em` through the one-class rule `.svg-inline--fa`. Never copy, patch, or replace that stylesheet: it would
drift from the package. To size an icon from the element around it, add an override rule in `src/styles/marketing.css`
named from the `<svg>`'s two classes joined with a dot (`class="svg-inline--fa fa-square-github"` gives
`.svg-inline--fa.fa-square-github`) that sets `height: inherit` and `width: inherit`. Two classes outrank FontAwesome's
one, so no `!important` is needed. Add or change the rule whenever an icon is added or swapped. The footer's social
icons are the example (spec 043); `tests/e2e/social-icon-size.spec.ts` fails if one has no rule.

## Contributing and setup

Read `CONTRIBUTING.md` and `setup.md` (companions to the constitution, with `SECURITY.md`,
`CODE_OF_CONDUCT.md`, `DCO`, `LICENSE`, and `NOTICE`). The rules that affect day-to-day work:

- Work is issue-driven: a GitHub issue written as a user story (Description, Acceptance Criteria,
  optional Technical Details), the spec updated before the change. A branch per issue is a suggestion, not a rule; small
  related changes may share a branch, so don't create a new branch unless asked.
- Commit with `git commit -s`, and end the subject with `Closes #N.` (or `Fixes #N.` for a bug
  fix), for example `Updated copy for Web Development. Closes #9.`
- Open a PR only when asked. Reviewer `andexor/write`, assigned to the user.
- Prerequisites come from `setup.md`. Node.js is installed with nvm, and Spec Kit with `install-spec-kit.sh`. Playwright needs
  `npx playwright install-deps webkit`, though WebKit still hangs on the owner's machine.
- Development targets Linux, preferably the latest Ubuntu LTS.
- AI-generated code and text are reviewed before acceptance: no tests that pass but prove
  nothing, and no machine-sounding prose.
- Report security issues per `SECURITY.md`, never in public issues or PRs.

## Tests

Write tests for behavior and for the rules in this file and the constitution (no link underlines, no `#top` links,
straight quotes, always dark, keyboard and focus behavior, accessibility). Do not write tests for copy or wording,
exact pixel sizes, colors, or spacing, for what the build already checks, or for a checker itself. Spec Kit specs,
plans, and tasks must not add such tests either. Changing copy must never mean changing a test. If a test breaks only
because the wording changed, delete the test. The owner has said the suite had far more tests than needed.

## Formatting

All code written for this site is formatted with Prettier: 4 spaces per indent level, no tabs, lines under about 120
characters as a guideline, not a hard rule, with no test for it (`.prettierrc.json`). Use `npm run format` and `npm run format:check`. This applies to the
source (`.ts`, `.tsx`, `.js`, `.mjs`, `.css`) and to the built site in `out/`. `design/`, `content/`, `specs/`,
and Markdown are not formatted. Anchor `.prettierignore` patterns with a leading `/`: an unanchored `content/` also
skips `src/components/content/`.

`npm run build` runs `next build` and then `scripts/copy-crawler-files.ts`, and then `scripts/format-site.ts`, which:

- Formats every built HTML page, the site stylesheet, and the site's own script chunk. The vendor chunks (React,
  Next.js, polyfills) stay minified.
- Relies on `next.config.ts`, which puts all `src/` code in one `site-*.js` chunk and tells Next's minifier to skip it.
- Adds the Cookiebot consent script (spec 076) first in each page's `<head>`, preceded by a preconnect link for
  `https://consentcdn.cookiebot.com` (spec 086), then one small inline script. React
  rejects the whitespace that pretty-printed HTML adds between elements (hydration error #418), so that inline script
  strips it before hydration. The Google tag (spec 098, `GOOGLE_TAG_SCRIPT` in `scripts/format-html.ts`) goes in every
  page's `<head>` right after the Cookiebot script, which must stay first, and before the structured data; Cookiebot's
  automatic blocking holds it until the visitor consents. A second small inline script follows the first one: it takes focus off Cookiebot's answer buttons
  on click, so Cookiebot's `aria-hidden` on the closing dialog does not trigger Chrome's "Blocked aria-hidden on an
  element because its descendant retained focus" warning. A third one (spec 082) moves Cookiebot's dialog elements
  (ids starting `CybotCookiebot`), which Cookiebot adds at the start of `<body>`, to the end of it, once the browser has finished receiving the page. Next.js puts a hidden
  metadata `<div>` first in `<body>`, and if Cookiebot's `<div>` is there when React hydrates, React matches it to the
  metadata `<div>` and throws #418 (a blank page for a first-time visitor, most often on the long Privacy Policy). The
  formatter fails the build if the formatted page would not have the same DOM as the original
  (`scripts/format-html.ts`).
- Puts an HTML comment directly before each of the footer's two cookie links (spec 083): `<!-- For GDPR -->` before Privacy
  Settings and `<!-- For CCPA -->` before Do Not Sell or Share My Personal Information. React cannot write HTML comments, so
  `addPrivacyComments` in `scripts/format-html.ts` adds them to the raw page before it is formatted, and the build fails,
  naming the page, if either link is not found exactly once. Both links are the same `PrivacySettingsLink` component.
- Removes the React Server Components data Next writes for each page: a `.txt` file beside the page (`company/about-us.txt`
  beside `company/about-us.html`, older Next versions) and the `__next.*.txt` files in a folder named like the page
  (`company/about-us/__next._full.txt`, and in `out/` itself for the home page; Next 16.4, issue 130), with any folder
  left empty. `tests/unit/build-output.test.ts` fails if one is left.
  The site's links are ordinary anchors, so nothing requests them. A `.txt` file with no page of the same name
  (`robots.txt`, `.well-known/security.txt`) stays.

Rules to keep in mind:

- The framework's data for each page, a dozen or more small inline scripts at the end of the body, stays inline, as
  Next.js writes it. Do not combine those scripts or move them to an external file (spec 041, retired): with
  Cookiebot's automatic blocking mode (`data-blockingmode="auto"`, spec 076) an external data script runs after the
  framework has closed its data stream, React starts with no page data ("Connection closed"), and the page goes blank.
  `tests/unit/build-output.test.ts` fails if a built page refers to `/_next/static/data/`.
- The Cookie Declaration (specs 078, 081, and 082) is the last section of the Privacy Policy, `/company/privacy-policy`: the line
  `<!-- cookie-declaration -->` in `content/company/privacy-policy.md` is turned into an empty slot,
  `<div id="cookie-declaration-slot" data-src="...cd.js">`, by `src/lib/content.ts`, built from the syntax tree because raw
  HTML in Markdown is still dropped. The script element is NOT in the page HTML: `CookieDeclaration.tsx` adds it to the
  slot after hydration. Put in the HTML, Cookiebot's script can change the page before React hydrates it, and in
  automatic blocking mode that is React error #418 and a blank page for a visitor with no saved choice. The slot sits
  inside the page's `data-raw-html` content, so React does not touch what Cookiebot adds there. It is not in the footer
  any more; the footer's Do Not Sell or Share link and its Privacy Settings link both reopen the Cookiebot banner (spec 083).
- Markdown-generated HTML is rendered with `dangerouslySetInnerHTML`. Give such an element `data-raw-html=""`: the
  formatter formats its content with whitespace-safe settings, and the script leaves it alone, because a newline
  between inline elements there is a visible space.
- Do not put a newline in React-rendered text, and do not rely on leading whitespace in a text node. The formatter
  cannot tell it from its own indentation, and the build fails with the file and token when it finds one.
- No line of built HTML starts with `>`. Do not switch the formatter to a mode that does that.

## License header

Every generated source code file (`.ts`/`.tsx`/`.js`/`.css`, shell scripts, etc.)
MUST start with this header, using that language's comment syntax:

```
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Andexor Network, Inc.
Author: Ed Jenkins <ed@andexor.net>
```

Documentation/spec files (Markdown) are not source code and do not need this header.

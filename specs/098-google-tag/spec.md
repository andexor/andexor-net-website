# Feature Specification: Google Tag on Every Page

**Feature Branch**: `152-google-tag-every-page`

**Created**: 2026-12-16

**Status**: Implemented (2026-12-16).

**Input**: User description: "Add the contents of ga.txt to every page: every service page, every company page, the
home page, the not-found page. This is supposed to go right after the opening of the head element, but Cookiebot
demands to be first, so it goes between Cookiebot and the schemas."

**Issue**: [#152](https://github.com/andexor/andexor-net-website/issues/152).

## Summary

Each built page's `<head>` now carries the Google tag: an async `gtm.js` script and a small inline script that sets up
`dataLayer` and `gtag`. It is added by `scripts/format-html.ts`, the same step that adds the Cookiebot script, so every
page the build writes gets it, with no per-page setup and no change to the Markdown pages.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visits are measured on every page (Priority: P1)

**Independent Test**: Build the site and open the home page, a service page, a company page, and the not-found page
(`out/404.html`). Each page's source has the snippet in `<head>`, after the Cookiebot script.

**Acceptance Scenarios**:

1. **Given** any built page,
   **When** its `<head>` is read,
   **Then** the Google tag snippet appears once.
2. **Given** any built page,
   **When** the order of the scripts in `<head>` is read,
   **Then** the Cookiebot preconnect link and script come first, the Google tag follows them, and the structured data
   (home page and content pages) follows the tag.
3. **Given** a visitor with no saved cookie choice,
   **When** the page loads,
   **Then** the tag does not run until the visitor accepts statistics cookies (both scripts are `type="text/plain"`
   with `data-cookieconsent="statistics"`, issue #155; automatic blocking alone let it load early), and the page
   hydrates with no React error #418.

## Requirements *(mandatory)*

- **FR-001**: Every page the build writes MUST have the Google tag snippet in `<head>`, exactly once.
- **FR-002**: The snippet MUST come right after the Cookiebot script and before the structured data blocks and the
  whitespace script. Cookiebot MUST stay first (spec 076).
- **FR-003**: The snippet MUST be one constant, `GOOGLE_TAG_SCRIPT` in `scripts/format-html.ts`, added in the same
  place as the Cookiebot script, and left out of the DOM comparison with the other added scripts.
- **FR-004**: No page's Markdown or React code changes. A page added later gets the tag with no other work.

## Success Criteria

- **SC-001**: `npm run build` passes, and every built page has the snippet once, after Cookiebot.
- **SC-002**: The unit tests and the e2e tests pass.

## Assumptions and Decisions

- The snippet is kept exactly as supplied, including its measurement id.
- The snippet is third-party code loaded from `googletagmanager.com`, and Google serves a changing script there, so it
  has no integrity attribute (the Cookiebot script has none either).
- The snippet is added at build time, like the Cookiebot script, because a script rendered by a React page lands in the
  body, and this one belongs in `<head>`.

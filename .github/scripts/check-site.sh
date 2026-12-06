#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Smoke test for the deployed static site. It only sends GET requests, so it is safe against production:
# it never posts to the Contact Us service. A new preview or deploy can take a few seconds to answer, so the
# whole check is tried again, ATTEMPTS times. Every bad answer prints its status and the headers that say who
# answered, so a failure explains itself.
#
# Checks (issue #140): the home page and every page in content/ answer 200 with HTML; every served file in public/
# (including .well-known/), robots.txt, and sitemap.xml answer 200; every rule in public/_redirects answers its status;
# and an unknown path answers 404. The lists come from the repository, not from the build, so a file that never reached
# the live site is a failure. Each request carries a cache-busting query, so a 404 that Cloudflare cached earlier cannot
# hide a fixed deploy. The 404 body is
# not checked: a Worker Preview answers an unknown path with the plain text "Not found" and does not serve out/404.html
# the way the production Worker does (found in the first CI run), so only the status is the same in both.
#
# Usage: check-site.sh BASE_URL [ATTEMPTS] [DELAY_SECONDS]

set -uo pipefail

BASE="${1:?usage: check-site.sh BASE_URL [ATTEMPTS] [DELAY_SECONDS]}"
BASE="${BASE%/}"
ATTEMPTS="${2:-10}"
DELAY="${3:-3}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BUST="ci=$(date +%s)"

BODY_FILE=$(mktemp)
HEADER_FILE=$(mktemp)
trap 'rm -f "${BODY_FILE}" "${HEADER_FILE}"' EXIT

# Prints the problem and returns 1 when PATH does not answer EXPECTED_STATUS. KIND "html" also needs an HTML body.
check_path() {
    local path="$1" expected="$2" kind="${3:-html}" status
    status=$(curl --silent --show-error --output "${BODY_FILE}" --dump-header "${HEADER_FILE}" \
        --max-time 20 --write-out '%{http_code}' "${BASE}${path}?${BUST}") || status="000"
    if [[ "${status}" != "${expected}" ]]; then
        echo "  ${path}: HTTP ${status}, expected ${expected}"
        grep -iE '^(server|cf-mitigated|cf-ray|content-type):' "${HEADER_FILE}" | sed 's/^/    /'
        head -c 200 "${BODY_FILE}" | sed 's/^/    body: /'
        echo
        return 1
    fi
    if [[ "${expected}" == "200" && "${kind}" == "html" ]] && ! grep -qi '<html' "${BODY_FILE}"; then
        echo "  ${path}: HTTP ${status} but the body is not an HTML page"
        head -c 200 "${BODY_FILE}" | sed 's/^/    body: /'
        echo
        return 1
    fi
    echo "  ${path}: HTTP ${status} ok"
}

for ((i = 1; i <= ATTEMPTS; i++)); do
    echo "attempt ${i}/${ATTEMPTS}: ${BASE}"
    FAILED=0
    check_path "/" 200 || FAILED=1
    while IFS= read -r -d '' file; do
        route="${file#"${ROOT}"/content/}"
        check_path "/${route%.md}" 200 || FAILED=1
    done < <(find "${ROOT}/content" -type f -name '*.md' ! -name README.md -print0)
    while IFS= read -r -d '' file; do
        check_path "/${file#"${ROOT}"/public/}" 200 any || FAILED=1
    done < <(find "${ROOT}/public" -type f ! -name _headers ! -name _redirects -print0)
    check_path "/robots.txt" 200 any || FAILED=1
    check_path "/sitemap.xml" 200 any || FAILED=1
    while read -r from _ code; do
        check_path "${from}" "${code}" any || FAILED=1
    done < <(grep -E '^/' "${ROOT}/public/_redirects")
    check_path "/ci-smoke-test-no-such-page" 404 || FAILED=1
    if ((FAILED == 0)); then
        exit 0
    fi
    if ((i < ATTEMPTS)); then
        sleep "${DELAY}"
    fi
done

echo "::error::${BASE} did not answer correctly after ${ATTEMPTS} attempts"
exit 1

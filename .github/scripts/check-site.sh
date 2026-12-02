#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Smoke test for the deployed static site. It only sends GET requests, so it is safe against production:
# it never posts to the Contact Us service. A new preview or deploy can take a few seconds to answer, so the
# whole check is tried again, ATTEMPTS times. Every bad answer prints its status and the headers that say who
# answered, so a failure explains itself.
#
# Checks: the home page and one content page answer 200 with HTML, and an unknown path answers 404 (the
# static-export 404 page, as wrangler.jsonc asks for).
#
# Usage: check-site.sh BASE_URL [ATTEMPTS] [DELAY_SECONDS]

set -uo pipefail

BASE="${1:?usage: check-site.sh BASE_URL [ATTEMPTS] [DELAY_SECONDS]}"
BASE="${BASE%/}"
ATTEMPTS="${2:-10}"
DELAY="${3:-3}"

BODY_FILE=$(mktemp)
HEADER_FILE=$(mktemp)
trap 'rm -f "${BODY_FILE}" "${HEADER_FILE}"' EXIT

# Prints the problem and returns 1 when PATH does not answer EXPECTED_STATUS with the expected kind of body.
check_path() {
    local path="$1" expected="$2" status
    status=$(curl --silent --show-error --output "${BODY_FILE}" --dump-header "${HEADER_FILE}" \
        --max-time 20 --write-out '%{http_code}' "${BASE}${path}") || status="000"
    if [[ "${status}" != "${expected}" ]]; then
        echo "  ${path}: HTTP ${status}, expected ${expected}"
        grep -iE '^(server|cf-mitigated|cf-ray|content-type):' "${HEADER_FILE}" | sed 's/^/    /'
        head -c 200 "${BODY_FILE}" | sed 's/^/    body: /'
        echo
        return 1
    fi
    if ! grep -qi '<html' "${BODY_FILE}"; then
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
    check_path "/company/privacy-policy" 200 || FAILED=1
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

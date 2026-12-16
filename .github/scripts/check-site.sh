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
# every rule in public/_headers shows up on a real file it matches (read from the file, so a header added or changed there
# is checked with no edit here; a line starting with ! must be absent); and an unknown path answers 404. The lists come from the repository, not from the build, so a file that never reached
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
# Tests point this at a made-up rules file.
HEADERS_FILE="${HEADERS_FILE:-${ROOT}/public/_headers}"

# The URL path a content file is served at: a folder's index.md is the folder's own address, never /index.
route_of() {
    local route="${1#"${ROOT}"/content/}"
    route="${route%.md}"
    route="${route%index}"
    route="${route%/}"
    echo "/${route}"
}

# Tests set this to print the content routes and stop, with no network.
if [[ -n "${PRINT_CONTENT_ROUTES:-}" ]]; then
    while IFS= read -r -d '' file; do route_of "${file}"; done \
        < <(find "${ROOT}/content" -type f -name '*.md' ! -name README.md -print0)
    exit 0
fi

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

# Every URL path the site should serve, to find a sample for each rule in public/_headers: the repository's own files and
# pages, plus out/ when it exists (the build's _next files are not in the repository).
CANDIDATES=("/")
while IFS= read -r -d '' file; do CANDIDATES+=("/${file#"${ROOT}"/public/}"); done \
    < <(find "${ROOT}/public" -type f ! -name _headers ! -name _redirects -print0)
while IFS= read -r -d '' file; do
    CANDIDATES+=("$(route_of "${file}")")
done < <(find "${ROOT}/content" -type f -name '*.md' ! -name README.md -print0)
if [[ -d "${ROOT}/out" ]]; then
    while IFS= read -r -d '' file; do CANDIDATES+=("/${file#"${ROOT}"/out/}"); done \
        < <(find "${ROOT}/out" -type f -print0)
fi

# Checks every header line of every rule in public/_headers against one real file the rule matches. A rule that matches
# no known file is a warning, not a failure: it is most likely a typo, but a rule for a file not built yet is allowed.
check_header_rules() {
    local line pattern="" rule_lines="" failed=0
    local -a patterns=()
    local -A rules=()
    while IFS= read -r line || [[ -n "${line}" ]]; do
        line="${line%$'\r'}"
        if [[ -z "${line//[[:space:]]/}" || "${line}" =~ ^[[:space:]]*# ]]; then
            continue
        elif [[ "${line}" =~ ^/ ]]; then
            pattern="${line}"
            patterns+=("${pattern}")
        elif [[ -n "${pattern}" ]]; then
            rules["${pattern}"]+="${line#"${line%%[![:space:]]*}"}"$'\n'
        fi
    done < "${HEADERS_FILE}"

    local sample candidate name want have found
    for pattern in "${patterns[@]}"; do
        sample=""
        for candidate in "${CANDIDATES[@]}"; do
            # shellcheck disable=SC2053
            if [[ "${candidate}" == ${pattern} ]]; then sample="${candidate}"; break; fi
        done
        if [[ -z "${sample}" ]]; then
            echo "::warning::_headers rule ${pattern} matches no known file, so it was not checked"
            continue
        fi
        curl --silent --show-error --output /dev/null --dump-header "${HEADER_FILE}" --max-time 20 \
            "${BASE}${sample}?${BUST}" || { echo "  _headers ${pattern}: no answer for ${sample}"; failed=1; continue; }
        while IFS= read -r rule_lines; do
            [[ -z "${rule_lines}" ]] && continue
            if [[ "${rule_lines}" == '!'* ]]; then
                name="${rule_lines#!}"; name="${name// /}"
                if grep -qiE "^${name}:" "${HEADER_FILE}"; then
                    echo "  ${sample}: header ${name} is present, _headers (${pattern}) says to remove it"; failed=1
                fi
                continue
            fi
            name="${rule_lines%%:*}"; want="${rule_lines#*:}"; want="${want#"${want%%[![:space:]]*}"}"
            found=0
            while IFS= read -r have; do
                have="${have%$'\r'}"; have="${have#*:}"; have="${have#"${have%%[![:space:]]*}"}"
                if [[ "${have}" == "${want}" ]]; then found=1; fi
            done < <(grep -iE "^${name}:" "${HEADER_FILE}")
            if ((found == 0)); then
                echo "  ${sample}: header ${name} is not '${want}' (rule ${pattern})"
                grep -iE "^${name}:" "${HEADER_FILE}" | sed 's/^/    got: /'
                failed=1
            else
                echo "  ${sample}: header ${name} ok"
            fi
        done <<< "${rules[${pattern}]}"
    done
    return "${failed}"
}

for ((i = 1; i <= ATTEMPTS; i++)); do
    echo "attempt ${i}/${ATTEMPTS}: ${BASE}"
    FAILED=0
    check_path "/" 200 || FAILED=1
    while IFS= read -r -d '' file; do
        check_path "$(route_of "${file}")" 200 || FAILED=1
    done < <(find "${ROOT}/content" -type f -name '*.md' ! -name README.md -print0)
    while IFS= read -r -d '' file; do
        check_path "/${file#"${ROOT}"/public/}" 200 any || FAILED=1
    done < <(find "${ROOT}/public" -type f ! -name _headers ! -name _redirects -print0)
    check_path "/robots.txt" 200 any || FAILED=1
    check_path "/sitemap.xml" 200 any || FAILED=1
    while read -r from _ code; do
        check_path "${from}" "${code}" any || FAILED=1
    done < <(grep -E '^/' "${ROOT}/public/_redirects")
    check_header_rules || FAILED=1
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

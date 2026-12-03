#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Run after a good production deploy. Deletes every pull request preview (pr-<number>) that is no longer needed: its
# pull request was merged and the merge is in the commit now in production, or it was closed without merging. It looks
# at all of them, not only the one just merged, so a missed event or a cancelled run is made up the next time.
# Other previews (ci-<run>-<attempt>) belong to the runs that made them.
#
# Usage: cleanup-previews.sh DEPLOYED_COMMIT
# Needs the full git history, GH_TOKEN, GITHUB_REPOSITORY, and the two CLOUDFLARE_ variables.

set -uo pipefail

SCRIPTS="$(dirname "$0")"
# shellcheck source=cloudflare-api.sh
source "${SCRIPTS}/cloudflare-api.sh"

DEPLOYED="${1:?usage: cleanup-previews.sh DEPLOYED_COMMIT}"
BODY_FILE=$(mktemp)
trap 'rm -f "${BODY_FILE}"' EXIT

STATUS=$(previews_api GET "?per_page=100" "${BODY_FILE}")
if [[ "${STATUS}" != 200 ]] || ! NAMES=$(jq -er '.success == true and (.result | type == "array")' "${BODY_FILE}" \
    > /dev/null && jq -r '.result[].name' "${BODY_FILE}"); then
    echo "::error::Could not list the previews: HTTP ${STATUS} $(head -c 300 "${BODY_FILE}")"
    exit 1
fi

FAILED=0
for NAME in ${NAMES}; do
    [[ "${NAME}" =~ ^pr-([0-9]+)$ ]] || continue
    NUMBER="${BASH_REMATCH[1]}"
    if ! PR=$(gh api "repos/${GITHUB_REPOSITORY:?is not set}/pulls/${NUMBER}" \
        --jq '"\(.state) \(.merged) \(.merge_commit_sha)"'); then
        echo "::error::Could not read pull request ${NUMBER}; preview ${NAME} was left."
        FAILED=1
        continue
    fi
    read -r STATE MERGED MERGE_COMMIT <<< "${PR}"
    if [[ "${STATE}" != closed ]]; then
        echo "${NAME}: pull request is ${STATE}; kept."
        continue
    fi
    if [[ "${MERGED}" == true ]]; then
        git merge-base --is-ancestor "${MERGE_COMMIT}" "${DEPLOYED}"
        CODE=$?
        if ((CODE == 1)); then
            echo "${NAME}: merged, but not in ${DEPLOYED} yet; kept."
            continue
        elif ((CODE != 0)); then
            echo "::error::git could not compare ${MERGE_COMMIT} with ${DEPLOYED}; preview ${NAME} was left."
            FAILED=1
            continue
        fi
    fi
    "${SCRIPTS}/delete-preview.sh" "${NAME}" || FAILED=1
done
exit "${FAILED}"

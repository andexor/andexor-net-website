#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Deletes the shared preview (the one a person looks at, filled by pull requests) when nothing needs it any more:
# its commit is live in production, or its pull request was closed without merging. A preview of an open pull request,
# or of a merge that is not deployed yet, is kept. Which commit it holds is read from preview-commit.txt, which ci.yml
# puts beside the site when it publishes there.
#
# shortcut: a preview published between the read and the delete is deleted too; re-running that pull request's CI
# brings it back. Cloudflare has no conditional delete.
#
# Usage: cleanup-shared-preview.sh DEPLOYED_COMMIT PREVIEW_NAME PREVIEW_URL
# Needs the full git history, GH_TOKEN, GITHUB_REPOSITORY, and the two CLOUDFLARE_ variables.

set -uo pipefail

SCRIPTS="$(dirname "$0")"
USAGE="usage: cleanup-shared-preview.sh DEPLOYED_COMMIT PREVIEW_NAME PREVIEW_URL"
DEPLOYED="${1:?${USAGE}}"
NAME="${2:?${USAGE}}"
URL="${3:?${USAGE}}"
BODY_FILE=$(mktemp)
trap 'rm -f "${BODY_FILE}"' EXIT

STATUS=$(curl --silent --show-error --max-time 30 --output "${BODY_FILE}" --write-out '%{http_code}' \
    "${URL}/preview-commit.txt") || true
if [[ "${STATUS}" == 404 ]]; then
    echo "${NAME}: there is no preview that a pull request published; nothing to delete."
    exit 0
fi
COMMIT=$(head -c 100 "${BODY_FILE}" | tr -d '[:space:]')
if [[ "${STATUS}" != 200 || ! "${COMMIT}" =~ ^[0-9a-f]{40}$ ]]; then
    echo "::error::Could not read which commit ${NAME} holds: HTTP ${STATUS}. It was left."
    exit 1
fi

# A commit this clone does not have is not in what was deployed.
if git cat-file -e "${COMMIT}^{commit}" 2> /dev/null; then
    git merge-base --is-ancestor "${COMMIT}" "${DEPLOYED}"
    CODE=$?
    if ((CODE == 0)); then
        echo "${NAME}: ${COMMIT} is live in production."
        exec "${SCRIPTS}/delete-preview.sh" "${NAME}"
    elif ((CODE != 1)); then
        echo "::error::git could not compare ${COMMIT} with ${DEPLOYED}; ${NAME} was left."
        exit 1
    fi
fi

# Not live. Keep it while a pull request that has the commit is open, or merged and waiting for its deploy.
if ! WANTED=$(gh api "repos/${GITHUB_REPOSITORY:?is not set}/commits/${COMMIT}/pulls" \
    --jq 'map(select(.state == "open" or .merged_at != null)) | length'); then
    echo "::error::Could not read the pull requests of ${COMMIT}; ${NAME} was left."
    exit 1
fi
if [[ "${WANTED}" != 0 ]]; then
    echo "${NAME}: ${COMMIT} belongs to a pull request that is open or not deployed yet; kept."
    exit 0
fi
echo "${NAME}: ${COMMIT} belongs only to pull requests closed without merging."
exec "${SCRIPTS}/delete-preview.sh" "${NAME}"

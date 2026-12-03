#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Deletes one Worker Preview and fails loudly when it cannot, because a preview left behind stays public.
# A preview that does not exist is already deleted. Tried three times, so a short Cloudflare outage does not leave it.
#
# Usage: delete-preview.sh PREVIEW_NAME

set -uo pipefail

# shellcheck source=cloudflare-api.sh
source "$(dirname "$0")/cloudflare-api.sh"

NAME="${1:?usage: delete-preview.sh PREVIEW_NAME}"
ATTEMPTS=3
BODY_FILE=$(mktemp)
trap 'rm -f "${BODY_FILE}"' EXIT

for ((i = 1; i <= ATTEMPTS; i++)); do
    STATUS=$(previews_api DELETE "/${NAME}" "${BODY_FILE}")
    case "${STATUS}" in
        2??) echo "Preview ${NAME} deleted."; exit 0 ;;
        404) echo "Preview ${NAME} does not exist; nothing to delete."; exit 0 ;;
    esac
    echo "::warning::attempt ${i}/${ATTEMPTS} to delete preview ${NAME}: HTTP ${STATUS} $(head -c 300 "${BODY_FILE}")"
    if ((i < ATTEMPTS)); then
        sleep "${RETRY_DELAY:-20}"
    fi
done

echo "::error::Preview ${NAME} was not deleted and is still public. HTTP 403 usually means the API token lacks" \
    "Workers Scripts: Edit. Delete it by hand with: npx wrangler preview delete --name ${NAME}"
exit 1

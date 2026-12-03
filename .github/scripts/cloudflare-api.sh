#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Shared by delete-preview.sh and cleanup-previews.sh; source it, do not run it. Calls the Worker Previews API with
# curl, so a job that only deletes previews needs no npm packages. Needs CLOUDFLARE_API_TOKEN and
# CLOUDFLARE_ACCOUNT_ID. The token is passed to curl on standard input, so it is not in a process list or a log.

# The Worker's name, from wrangler.jsonc in the working directory.
worker_name() {
    grep -oP '"name":\s*"\K[^"]+' wrangler.jsonc | head -1
}

# previews_api METHOD SUFFIX BODY_FILE: calls .../previews<SUFFIX>, writes the answer to BODY_FILE, and prints the
# HTTP status (000 when there was no answer).
previews_api() {
    local method="$1" suffix="$2" body="$3" worker
    worker=$(worker_name) || return 1
    printf 'header = "Authorization: Bearer %s"\n' "${CLOUDFLARE_API_TOKEN:?is not set}" \
        | curl --config - --silent --show-error --max-time 30 --request "${method}" --output "${body}" \
            --write-out '%{http_code}' \
            "https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID:?is not set}/workers/workers/${worker}/previews${suffix}" \
        || true
}

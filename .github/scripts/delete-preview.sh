#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Deletes one Worker Preview and fails loudly when it cannot, because a preview left behind stays public.
# Tried three times, so a short Cloudflare outage does not leave it.
#
# Usage: delete-preview.sh PREVIEW_NAME

set -uo pipefail

NAME="${1:?usage: delete-preview.sh PREVIEW_NAME}"

if ! "$(dirname "$0")/retry.sh" 3 20 npx --no-install wrangler preview delete --name "${NAME}"; then
    echo "::error::Preview ${NAME} was not deleted and is still public. If Cloudflare says 'No access to the" \
        "specified resource', the API token lacks Workers Scripts: Edit. Delete it by hand with:" \
        "npx wrangler preview delete --name ${NAME}"
    exit 1
fi

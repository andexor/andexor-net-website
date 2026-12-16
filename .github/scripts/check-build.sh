#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Fails if a file the repository should serve is missing from out/ (spec 097, issue #140). Run from the repository root
# on the build that is about to be deployed. The lists come from public/ and content/, not from out/, so a file lost
# between the build and the deploy (for example a hidden folder dropped by an artifact upload) cannot hide itself.

set -uo pipefail

# shellcheck source=content-lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/content-lib.sh"

MISSING=0
need() {
    if [[ ! -f "out/$1" ]]; then
        echo "::error::out/$1 is missing (expected from $2)"
        MISSING=1
    fi
}

if [[ ! -d out ]]; then
    echo "::error::out/ does not exist"
    exit 1
fi

while IFS= read -r -d '' file; do
    need "${file#public/}" "public/"
done < <(find public -type f -print0)

while IFS= read -r -d '' file; do
    is_draft "${file}" && continue
    route="${file#content/}"
    route="${route%.md}"
    # A folder's index.md is built as the folder's own page (services/web-development.html), not folder/index.html.
    need "${route%/index}.html" "${file}"
done < <(find content -type f -name '*.md' ! -name README.md -print0)

need robots.txt content/
need sitemap.xml content/
need index.html "the home page"
need 404.html "the not-found page"

if ((MISSING != 0)); then
    exit 1
fi
echo "out/ has every file from public/ and content/"

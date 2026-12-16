#!/bin/bash

# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Andexor Network, Inc.
# Author: Ed Jenkins <ed@andexor.net>

# Shared by check-site.sh and check-build.sh, which both list the pages in content/. A page with `draft: true` in its
# frontmatter is not built (listContentSlugs in src/lib/content.ts), so a script that lists pages must skip it, or it
# asks for a page that does not exist (issue #151). Source this file; do not copy the test.

# Returns 0 when the Markdown file's frontmatter has `draft: true`.
# shortcut: reads only the plain `draft: true` line, not YAML variants such as quoted values; upgrade if one is used.
is_draft() {
    awk 'NR == 1 && $0 != "---" { exit 1 }
         NR > 1 && $0 == "---" { exit !found }
         /^draft:[[:space:]]*true[[:space:]]*$/ { found = 1 }
         END { exit !found }' "$1"
}

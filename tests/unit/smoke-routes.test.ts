// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listContentSlugs } from "@/lib/content";

// Issue #142: the smoke test (.github/scripts/check-site.sh) builds each page's address from its Markdown path. A
// folder's index.md is served at the folder's address, so the script must never ask for /index.
const SCRIPT = path.resolve(__dirname, "../../.github/scripts/check-site.sh");

describe("smoke test page addresses", () => {
    it("are the addresses the site serves, with no /index", () => {
        const printed = execFileSync("bash", [SCRIPT, "http://unused"], {
            env: { ...process.env, PRINT_CONTENT_ROUTES: "1" },
            encoding: "utf8",
        })
            .split("\n")
            .filter(Boolean);
        for (const slug of listContentSlugs()) {
            const route = "/" + slug.filter((part) => part !== "index").join("/");
            expect(printed).toContain(route);
        }
        expect(printed.filter((route) => route.endsWith("/index"))).toEqual([]);
    });
});

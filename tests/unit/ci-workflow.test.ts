// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Issue 134: a preview delete failed for a day behind a warning while every run stayed green.
describe("CI workflow", () => {
    const workflow = fs.readFileSync(path.resolve(__dirname, "../../.github/workflows/ci.yml"), "utf8");

    it("never turns a failed step into a success", () => {
        // `||` is fine in an `if:` expression; in a shell line it must not lead to a command that succeeds.
        expect(workflow).not.toMatch(
            /\|\|\s*\\?\s*(echo|true\b|printf|:)|\|\| *\\\n\s*(echo|true\b)|continue-on-error/,
        );
    });
});

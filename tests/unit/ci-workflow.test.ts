// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Issue 134: a preview delete failed for a day behind a warning while every run stayed green.
describe("CI workflows", () => {
    const directory = path.resolve(__dirname, "../../.github/workflows");

    it.each(["ci.yml", "preview-close.yml"])("%s never turns a failed step into a success", (name) => {
        const workflow = fs.readFileSync(path.join(directory, name), "utf8");
        // `||` is fine in an expression; in a shell line it must not lead to a command that succeeds.
        expect(workflow).not.toMatch(/\|\|\s*\\?\s*(echo|true\b|printf|:\s)|continue-on-error/);
    });
});

// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

// Issue #142: the production deploy's completeness check (.github/scripts/check-build.sh) expected a folder's index.md
// at folder/index.html, but the build writes folder.html. It must accept what the build writes.
const SCRIPT = path.resolve(__dirname, "../../.github/scripts/check-build.sh");
let dir = "";

function write(file: string): void {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), "x");
}

function run(): number | null {
    return spawnSync("bash", [SCRIPT], { cwd: dir, encoding: "utf8" }).status;
}

function site(built: string): void {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-build-"));
    write("public/favicon.ico");
    write("content/robots.txt");
    write("content/sitemap.xml");
    write("content/services/web/index.md");
    for (const file of ["favicon.ico", "robots.txt", "sitemap.xml", "index.html", "404.html", built]) write(`out/${file}`);
}

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("build completeness check", () => {
    it("accepts a folder's index.md built as the folder's page", () => {
        site("services/web.html");
        expect(run()).toBe(0);
    });

    it("fails when that page is missing", () => {
        site("services/other.html");
        expect(run()).toBe(1);
    });
});

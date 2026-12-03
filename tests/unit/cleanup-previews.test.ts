// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Spec 097 FR-009: which previews the pipeline deletes after a production deploy. curl, gh, and git are stand-ins, so
// nothing reaches Cloudflare or GitHub.
const ROOT = path.resolve(__dirname, "../..");
const stubs = fs.mkdtempSync(path.join(os.tmpdir(), "previews-"));
const deletedLog = path.join(stubs, "deleted");

const stub = (name: string, script: string) =>
    fs.writeFileSync(path.join(stubs, name), `#!/bin/bash\n${script}\n`, { mode: 0o755 });

stub(
    "curl",
    `while (($#)); do case "$1" in --request) method=$2;; --output) out=$2;; https://*) url=$1;; esac; shift; done
if [[ $method == GET ]]; then
    echo '{"success":true,"result":[{"name":"pr-1"},{"name":"pr-2"},{"name":"pr-3"},{"name":"pr-4"},{"name":"ci-9-1"}]}' > "$out"
    printf '%s' "\${LIST_STATUS:-200}"
else
    echo "\${url##*/}" >> "${deletedLog}"
    printf '%s' "\${DELETE_STATUS:-200}"
fi`,
);
// 1 is open, 2 is merged and deployed, 3 is merged but not in the deployed commit, 4 is closed unmerged.
stub(
    "gh",
    `case "$2" in */1) echo "open false none";; */2) echo "closed true live";;
*/3) echo "closed true later";; */4) echo "closed false none";; esac`,
);
stub("git", `[[ $3 == live ]]`);

function cleanup(env: Record<string, string> = {}) {
    fs.rmSync(deletedLog, { force: true });
    const run = spawnSync("bash", [".github/scripts/cleanup-previews.sh", "deployed"], {
        cwd: ROOT,
        encoding: "utf8",
        env: {
            ...process.env,
            PATH: `${stubs}:${process.env.PATH}`,
            CLOUDFLARE_API_TOKEN: "test",
            CLOUDFLARE_ACCOUNT_ID: "test",
            GITHUB_REPOSITORY: "test/test",
            RETRY_DELAY: "0",
            ...env,
        },
    });
    const deleted = fs.existsSync(deletedLog) ? fs.readFileSync(deletedLog, "utf8").trim().split("\n") : [];
    return { status: run.status, deleted: [...new Set(deleted)] };
}

describe("preview cleanup", () => {
    afterAll(() => fs.rmSync(stubs, { recursive: true, force: true }));

    it("deletes only previews that are live in production or closed unmerged", () => {
        expect(cleanup()).toEqual({ status: 0, deleted: ["pr-2", "pr-4"] });
    });

    it("fails when a delete is refused", () => {
        expect(cleanup({ DELETE_STATUS: "403" }).status).toBe(1);
    });

    it("fails and deletes nothing when the previews cannot be listed", () => {
        expect(cleanup({ LIST_STATUS: "500" })).toEqual({ status: 1, deleted: [] });
    });
});

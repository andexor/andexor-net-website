// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Spec 097 FR-009: when the shared preview is deleted. curl, gh, and git are stand-ins, so nothing reaches Cloudflare
// or GitHub.
const ROOT = path.resolve(__dirname, "../..");
const stubs = fs.mkdtempSync(path.join(os.tmpdir(), "previews-"));
const deletedLog = path.join(stubs, "deleted");

const stub = (name: string, script: string) =>
    fs.writeFileSync(path.join(stubs, name), `#!/bin/bash\n${script}\n`, { mode: 0o755 });

stub(
    "curl",
    `while (($#)); do case "$1" in --request) method=$2;; --output) out=$2;; esac; shift; done
if [[ $method == DELETE ]]; then
    echo deleted >> "${deletedLog}"
    printf '%s' "\${DELETE_STATUS:-200}"
else
    printf '%040d' 0 > "$out"
    printf '%s' "\${READ_STATUS:-200}"
fi`,
);
stub("gh", `echo "\${WANTED:-0}"`);
stub("git", `[[ $1 == cat-file ]] && exit 0; exit "\${NOT_LIVE:-0}"`);

function cleanup(env: Record<string, string> = {}) {
    fs.rmSync(deletedLog, { force: true });
    const run = spawnSync(
        "bash",
        [".github/scripts/cleanup-shared-preview.sh", "deployed", "preview", "https://preview.invalid"],
        {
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
        },
    );
    return { status: run.status, deleted: fs.existsSync(deletedLog) };
}

describe("shared preview cleanup", () => {
    afterAll(() => fs.rmSync(stubs, { recursive: true, force: true }));

    it("deletes a preview whose commit is live in production", () => {
        expect(cleanup()).toEqual({ status: 0, deleted: true });
    });

    it("keeps a preview that an open or not yet deployed pull request needs", () => {
        expect(cleanup({ NOT_LIVE: "1", WANTED: "1" })).toEqual({ status: 0, deleted: false });
    });

    it("deletes a preview of a pull request closed without merging", () => {
        expect(cleanup({ NOT_LIVE: "1", WANTED: "0" })).toEqual({ status: 0, deleted: true });
    });

    it("fails when the delete is refused", () => {
        expect(cleanup({ DELETE_STATUS: "403" }).status).toBe(1);
    });

    it("fails and deletes nothing when the preview cannot be read", () => {
        expect(cleanup({ READ_STATUS: "500" })).toEqual({ status: 1, deleted: false });
    });
});

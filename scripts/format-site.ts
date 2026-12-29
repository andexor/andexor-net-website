// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

// Post-build pass: makes the built site readable (specs/038-readable-generated-code).
// Run after `next build` by `npm run build`. Formats the HTML pages, the site stylesheet, and the
// site's own script chunk. Third-party chunks are left minified.

import { readdir, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { format } from "prettier";
import { addPrivacyComments, formatHtml } from "./format-html";
import { fileGroup } from "./site-files";
import { listContentSlugs } from "../src/lib/content";
import { getContentStructuredData, getNotFoundStructuredData } from "../src/lib/structured-data";

const ROOT = process.cwd();
const OUT = join(ROOT, "out");

const PRETTIER_OPTIONS = { tabWidth: 4, useTabs: false, printWidth: 120 } as const;

async function* walk(directory: string): AsyncGenerator<string> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) yield* walk(path);
        else yield path;
    }
}

// Next.js adds its own plain `noindex` robots tag to the not-found page. The page sets "noindex, nofollow" itself
// (spec 030), so the plain one is removed and the page keeps exactly one robots tag.
const FRAMEWORK_NOINDEX = /<meta name="robots" content="noindex"\s*\/?>/g;

function removeFrameworkNoindex(html: string, name: string): string {
    const found = html.match(FRAMEWORK_NOINDEX)?.length ?? 0;
    if (found !== 1) throw new Error(`${name}: expected 1 framework noindex tag, found ${found}`);
    return html.replace(FRAMEWORK_NOINDEX, "");
}

// One built page: add the footer comments (spec 083), then format it. The framework's data scripts stay inline, where
// Next.js wrote them: Cookiebot's automatic blocking mode breaks a page whose data script is an external file (spec 041,
// retired).
async function formatPage(source: string, name: string, contentData: Map<string, object[]>): Promise<string> {
    const original = name === "out/404.html" ? removeFrameworkNoindex(source, name) : source;
    // The home page's head carries the Organization, Person, WebSite, and WebPage structured data (specs 090 and 091),
    // and a content page's head carries its own Service, BreadcrumbList, and FAQPage data.
    const jsonLD = name === "out/index.html" ? true : contentData.get(name);
    return formatHtml(addPrivacyComments(original, name), name, { jsonLD });
}

// Off: the content pages and the Page not found page get no ImageObject structured data (issue #170). Set to true to
// bring it back. The logo's ImageObject on the home page is commented out in src/lib/schema/webpage.ts.
const IMAGE_STRUCTURED_DATA: boolean = false;

// The structured data of every content page, keyed by the built page's path (`out/services/web-hosting.html`).
async function readContentData(): Promise<Map<string, object[]>> {
    const data = new Map<string, object[]>();
    for (const slug of listContentSlugs()) {
        data.set(
            `out/${slug.join("/")}.html`,
            await getContentStructuredData(slug, undefined, undefined, IMAGE_STRUCTURED_DATA),
        );
    }
    if (IMAGE_STRUCTURED_DATA) data.set("out/404.html", getNotFoundStructuredData());
    return data;
}

// Next.js writes React Server Components data for client-side navigation with next/link and for prefetching. Older
// versions wrote one file beside each page (`about-us.txt` beside `about-us.html`); Next 16.4 writes a set of
// `__next.*.txt` files in a folder named like the page (`about-us/__next._full.txt`, and in `out/` itself for the home
// page). The site's links are ordinary anchors (spec 041), so nothing ever requests them, and they are removed after
// the pages are formatted, with any folder that is left empty. A .txt file that is neither, such as robots.txt or
// .well-known/security.txt, is not a payload and stays.
const NEXT_DATA_FILE = /^__next\..*\.txt$/;

async function removePagePayloads(pages: Set<string>, textFiles: string[]): Promise<number> {
    let removed = 0;
    const folders = new Set<string>();
    for (const path of textFiles) {
        const beside = pages.has(path.slice(0, -".txt".length));
        const inFolder = NEXT_DATA_FILE.test(basename(path));
        if (!beside && !inFolder) continue;
        await unlink(path);
        removed += 1;
        if (inFolder) folders.add(dirname(path));
    }
    for (const folder of folders) {
        if (folder !== OUT && (await readdir(folder)).length === 0) await rmdir(folder);
    }
    return removed;
}

async function main(): Promise<void> {
    const changed: Record<string, number> = {};
    const pages = new Set<string>();
    const textFiles: string[] = [];
    const contentData = await readContentData();
    for await (const path of walk(OUT)) {
        if (path.endsWith(".html")) pages.add(path.slice(0, -".html".length));
        else if (path.endsWith(".txt")) textFiles.push(path);
        const name = relative(ROOT, path).split("\\").join("/");
        const group = fileGroup(name);
        if (group !== "built-html" && group !== "built-site-css" && group !== "built-site-js") continue;

        const original = await readFile(path, "utf8");
        const formatted =
            group === "built-html"
                ? await formatPage(original, name, contentData)
                : // The ignore files are not read by the API, so `out/` (which .gitignore lists) is formatted.
                  await format(original, { ...PRETTIER_OPTIONS, parser: group === "built-site-css" ? "css" : "babel" });

        // A silent no-op would leave minified output behind, so a file that did not change is an error.
        if (formatted === original) throw new Error(`${name}: formatting changed nothing`);
        await writeFile(path, formatted);
        changed[group] = (changed[group] ?? 0) + 1;
    }
    for (const group of ["built-html", "built-site-css", "built-site-js"]) {
        if (!changed[group]) throw new Error(`No ${group} files were found in out/; did next build run?`);
    }
    const removed = await removePagePayloads(pages, textFiles);
    console.log(
        `Formatted built site: ${Object.entries(changed)
            .map(([g, n]) => `${n} ${g}`)
            .join(", ")}; removed ${removed} page payload .txt files`,
    );
}

// Not awaited at the top level: Node may load a TypeScript file as a CommonJS module, where that is an error.
main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});

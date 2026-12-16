// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

// Pretty-prints a built HTML page (specs/038-readable-generated-code/research.md, section 4).
//
// React hydrates by matching the DOM node for node, and it rejects the whitespace text nodes that a
// formatter adds between elements. So the page is formatted normally, one small inline script is added
// first in <head> to strip that whitespace before React hydrates, and a gate proves that the stripped
// result has the same DOM as the unformatted page.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { format } from "prettier";
import { JsonLD } from "../src/components/JsonLD";
import organization from "../src/lib/schema/organization.json";
import person from "../src/lib/schema/ed.json";
import website from "../src/lib/schema/website.json";
import webPage from "../src/lib/schema/webpage.json";

const TEXT_SPACE = "\uE000";
const TEXT_NEWLINE = "\uE001";

/** Elements whose content is raw text (or not compared as text). */
const RAW_ELEMENTS = ["script", "style", "noscript"];

/**
 * Preconnect hint for the address the Cookiebot script fetches its banner files from (spec 086). It goes in front of
 * the Cookiebot script so the connection starts as early as possible. `crossorigin` lets the script's cross-origin
 * requests reuse the connection.
 */
export const COOKIEBOT_PRECONNECT = '<link rel="preconnect" href="https://consentcdn.cookiebot.com" crossorigin="">';

/**
 * The Cookiebot consent script (spec 076). It must be the first script in <head> so that its automatic blocking runs
 * before any other script, so it goes in front of the whitespace script. No async or defer.
 */
export const COOKIEBOT_SCRIPT =
    '<script id="Cookiebot" src="https://consent.cookiebot.com/uc.js" ' +
    'data-cbid="ba75dc6a-d85e-4740-891e-dd0cc31a62dd" data-blockingmode="auto" type="text/javascript"></script>';

/**
 * The Google tag (spec 098). It goes in every page's <head> right after the Cookiebot script, which must stay first,
 * and before the structured data. Both scripts are type="text/plain" with data-cookieconsent="statistics" (issue #155),
 * so the browser never runs them and Cookiebot activates them only after the visitor accepts statistics cookies.
 * Automatic blocking alone did not hold the tag.
 */
export const GOOGLE_TAG_SCRIPT = `<script type="text/plain" data-cookieconsent="statistics" async src="https://www.googletagmanager.com/gtm.js?id=GTM-NJ759Q5R"></script>
<script type="text/plain" data-cookieconsent="statistics">
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
</script>`;

/**
 * The Organization structured data for the home page (spec 090). The `JsonLD` component is rendered to a string here,
 * at build time, because a script rendered by a React page lands in the body, and this block belongs in <head>.
 */
export const ORGANIZATION_JSON_LD = renderToStaticMarkup(createElement(JsonLD, { data: organization }));

/** The Person structured data for the home page (spec 091), built the same way and placed right after the Organization block. */
export const PERSON_JSON_LD = renderToStaticMarkup(createElement(JsonLD, { data: person }));

/** The WebSite structured data for the home page, built the same way and placed right after the Person block. */
export const WEBSITE_JSON_LD = renderToStaticMarkup(createElement(JsonLD, { data: website }));

/** The WebPage structured data for the home page, placed right after the WebSite block. */
export const WEB_PAGE_JSON_LD = renderToStaticMarkup(createElement(JsonLD, { data: webPage }));

/** The home page's structured data blocks, in the order they appear in its head. */
const HOME_JSON_LD = [ORGANIZATION_JSON_LD, PERSON_JSON_LD, WEBSITE_JSON_LD, WEB_PAGE_JSON_LD];

/** One structured data block as the script element written into <head>. */
export function renderJsonLD(data: object): string {
    return renderToStaticMarkup(createElement(JsonLD, { data }));
}

/** The script injected in <head>, right after the Cookiebot script. It must match `stripAddedWhitespace` below. */
export const WHITESPACE_SCRIPT = `<script>
(function () {
    var SKIP = /^(PRE|TEXTAREA|SCRIPT|STYLE|NOSCRIPT)$/;
    function skipped(element) {
        return SKIP.test(element.nodeName) || (element.hasAttribute && element.hasAttribute("data-raw-html"));
    }
    function clean(node) {
        var parent = node.parentNode;
        if (!parent || node.data.indexOf("\\n") < 0) return;
        for (var up = parent; up && up.nodeType === 1; up = up.parentNode) if (skipped(up)) return;
        var text = node.data.replace(/^\\s*\\n\\s*/, "").replace(/\\n\\s*$/, "");
        if (text === "") parent.removeChild(node);
        else if (text !== node.data) node.data = text;
    }
    function sweep(element) {
        for (var child = element.firstChild, next; child; child = next) {
            next = child.nextSibling;
            if (child.nodeType === 3) clean(child);
            else if (child.nodeType === 1 && !skipped(child)) sweep(child);
        }
    }
    new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
            for (var j = 0; j < records[i].addedNodes.length; j++) {
                var added = records[i].addedNodes[j];
                if (added.nodeType === 3) clean(added);
                else if (added.nodeType === 1 && !skipped(added)) sweep(added);
            }
        }
    }).observe(document, { childList: true, subtree: true });
    sweep(document.documentElement);
})();
</script>`;

/**
 * Injected after the whitespace script. When a visitor answers the Cookiebot banner, Cookiebot hides the dialog with
 * aria-hidden while the clicked button still has focus, and Chrome logs "Blocked aria-hidden on an element because its
 * descendant retained focus". Taking focus off that button first (capture phase, so before Cookiebot's own handler)
 * avoids the warning. Only the answer buttons are touched, so keyboard use of the rest of the dialog is unchanged.
 */
export const COOKIEBOT_FOCUS_SCRIPT = `<script>
(function () {
    document.addEventListener(
        "click",
        function (event) {
            var button = event.target && event.target.closest && event.target.closest("#CybotCookiebotDialog button");
            if (button && /Allow|Decline|Accept/.test(button.id) && document.activeElement === button) button.blur();
        },
        true
    );
})();
</script>`;

/**
 * Injected after the focus script (spec 082). Cookiebot adds its dialog to the start of <body>, ahead of the hidden
 * <div> Next.js puts first for the page's metadata. If that happens before React hydrates the page, React matches
 * Cookiebot's <div> to the metadata <div>, sees a different `hidden` attribute, and throws error #418, which blanks the
 * page. The longer the page is to hydrate (the Privacy Policy), the likelier that is, and it needs a visitor with no
 * saved choice, because only then is the dialog added. This moves Cookiebot's elements to the end of <body> as soon as
 * they are added, a microtask later, before React can look at the page. Only the run of Cookiebot elements at the
 * start of <body> moves, so two of them cannot keep moving each other.
 */
export const COOKIEBOT_DIALOG_SCRIPT = `<script>
(function () {
    function isCookiebot(node) {
        return node.nodeType === 1 && /^CybotCookiebot/.test(node.id);
    }
    function isBlank(node) {
        return node.nodeType === 3 && !node.data.trim();
    }
    function leadsBody(node) {
        for (var before = node.previousSibling; before; before = before.previousSibling) {
            if (!isCookiebot(before) && !isBlank(before)) return false;
        }
        for (var after = node.nextSibling; after; after = after.nextSibling) {
            if (!isCookiebot(after) && !isBlank(after)) return true;
        }
        return false;
    }
    // Cookiebot can add its elements while the browser is still receiving the page. Moving them to the end of <body>
    // then would leave them in the middle of it, because the rest of the page is added after them. So the move waits
    // for the end of parsing and takes whatever Cookiebot has put at the start by then.
    function move() {
        var body = document.body;
        if (!body || document.readyState === "loading") return;
        Array.prototype.slice.call(body.childNodes).forEach(function (node) {
            if (isCookiebot(node) && leadsBody(node)) body.appendChild(node);
        });
    }
    document.addEventListener("DOMContentLoaded", move);
    new MutationObserver(function (records) {
        if (records.some(function (record) { return record.target === document.body; })) move();
    }).observe(document.documentElement, { childList: true, subtree: true });
})();
</script>`;

/**
 * Spec 083: puts `<!-- For GDPR -->` directly before the Privacy Settings link and `<!-- For CCPA -->` directly before
 * the Do Not Sell or Share My Personal Information link, so the page source says which law each one serves. React cannot
 * write an HTML comment, so this runs on the raw built page before it is formatted, and the DOM check in `formatHtml`
 * then sees the comments on both sides. Only an `<a>` start tag is matched, so the same words in the framework's data
 * scripts are left alone. Each link must be found exactly once, or the build stops and names the page.
 */
const PRIVACY_COMMENTS: ReadonlyArray<{ text: string; comment: string }> = [
    { text: "Privacy Settings", comment: "<!-- For GDPR -->" },
    { text: "Do Not Sell or Share My Personal Information", comment: "<!-- For CCPA -->" },
];

export function addPrivacyComments(html: string, file: string): string {
    let result = html;
    for (const { text, comment } of PRIVACY_COMMENTS) {
        const link = new RegExp(`<a\\b[^>]*>${text}</a>`, "g");
        const found = result.match(link)?.length ?? 0;
        if (found !== 1) throw new Error(`${file}: expected 1 "${text}" link, found ${found}`);
        result = result.replace(link, (match) => `${comment}${match}`);
    }
    return result;
}

/**
 * What the script does to one text node: remove a newline and the indentation around it at the edges.
 * Spaces before a trailing newline are kept, because a trailing space in the original (as in "page. <a>")
 * is followed by the newline the formatter added, never preceded by one.
 */
export function stripAddedWhitespace(text: string): string {
    if (!text.includes("\n")) return text;
    return text.replace(/^\s*\n\s*/, "").replace(/\n\s*$/, "");
}

/** The references React writes for a straight apostrophe, and for a straight double quote in text. */
const APOSTROPHE_REFERENCES = ["&#x27;", "&#39;"];
const QUOTE_REFERENCE = "&quot;";

function plainQuotesInText(text: string): string {
    let result = text;
    for (const reference of APOSTROPHE_REFERENCES) result = result.replaceAll(reference, "'");
    return result.replaceAll(QUOTE_REFERENCE, '"');
}

// In an attribute value written with double quotes, an apostrophe is valid as it is; a double quote is not, so an
// escaped double quote stays escaped.
function plainQuotesInTag(tag: string): string {
    return tag.replace(/="([^"]*)"/g, (_, value: string) => {
        let plain = value;
        for (const reference of APOSTROPHE_REFERENCES) plain = plain.replaceAll(reference, "'");
        return `="${plain}"`;
    });
}

/**
 * Writes apostrophes and double quotes as the plain characters, so the page says "We'll" rather than the escape React
 * writes (specs/040-straight-quotes-only). The DOM is the same. Script, style, and noscript content is left alone.
 */
export function plainQuotes(html: string): string {
    return html
        .split(
            /(<script\b[\s\S]*?<\/script(?:\s[^>]*)?>|<style\b[\s\S]*?<\/style(?:\s[^>]*)?>|<noscript\b[\s\S]*?<\/noscript(?:\s[^>]*)?>)/i,
        )
        .map((part, index) =>
            index % 2 === 1
                ? part
                : part.replace(/<[^>]*>|[^<]+/g, (token) =>
                      token.startsWith("<") ? plainQuotesInTag(token) : plainQuotesInText(token),
                  ),
        )
        .join("");
}

/** Splits HTML into tokens. Raw-text elements keep their open tag, raw content, and close tag as separate tokens. */
export function tokenize(html: string): string[] {
    const tokens: string[] = [];
    const pattern = new RegExp(
        `<!--[\\s\\S]*?-->|<(${RAW_ELEMENTS.join("|")})\\b[^>]*>[\\s\\S]*?</\\1\\s*>|<[^>]+>|[^<]+`,
        "gi",
    );
    for (const match of html.matchAll(pattern)) {
        const token = match[0];
        const rawName = match[1]?.toLowerCase();
        if (rawName) {
            const open = token.match(/^<[^>]*>/)![0];
            const close = token.match(/<\/[^>]*>$/)![0];
            const content = token.slice(open.length, token.length - close.length);
            tokens.push(normalizeTag(open));
            // Scripts are formatted by Prettier on purpose, so only styles and noscript content must match.
            tokens.push(rawName === "script" ? "RAW:script" : `RAW:${content}`);
            tokens.push(normalizeTag(close));
        } else if (token.startsWith("<!--")) {
            tokens.push(token);
        } else if (token.startsWith("<")) {
            tokens.push(normalizeTag(token));
        } else {
            // The plain and escaped quotes are the same text (spec 040).
            tokens.push(plainQuotesInText(token));
        }
    }
    return tokens;
}

/** Lowercases names, drops the self-closing slash, and sorts attributes, so Prettier's spelling changes compare equal. */
function normalizeTag(tag: string): string {
    if (/^<!doctype/i.test(tag)) return "<!doctype html>";
    const match = tag.match(/^<(\/?)([a-zA-Z][^\s/>]*)([\s\S]*?)\/?>$/);
    if (!match) return tag;
    const [, slash, name, rest] = match;
    const attributes: string[] = [];
    for (const attribute of rest.matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        const attributeName = attribute[1].toLowerCase();
        let value = attribute[2] ?? attribute[3] ?? attribute[4] ?? "";
        // Prettier may switch an attribute to single quotes and unescape the double quotes inside it.
        value = value.replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&#39;", "'");
        // Prettier respaces inline styles ("--i:1" becomes "--i: 1"), which does not change them.
        if (attributeName === "style") value = value.replace(/\s*([:;])\s*/g, "$1").replace(/;$/, "");
        attributes.push(`${attributeName}="${value}"`);
    }
    attributes.sort();
    return `<${slash}${name.toLowerCase()}${attributes.length ? " " : ""}${attributes.join(" ")}>`;
}

/** Tokens as a browser sees them once the whitespace script has run: added whitespace removed. */
function strippedTokens(html: string): string[] {
    const result: string[] = [];
    for (const token of tokenize(html)) {
        if (token.startsWith("RAW:") || token.startsWith("<")) {
            result.push(token);
        } else {
            const text = stripAddedWhitespace(token);
            if (text !== "") result.push(text);
        }
    }
    return result;
}

const REGION_OPEN = /<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*\sdata-raw-html\b[^>]*>/g;

function regionMarker(index: number): string {
    return `\uE100${index}\uE101`;
}

/**
 * Cuts out the content of every element marked `data-raw-html` (Markdown-generated HTML that React does not
 * hydrate). The skeleton keeps a marker where each one was.
 */
export function extractRegions(html: string): { skeleton: string; regions: string[] } {
    const regions: string[] = [];
    let skeleton = "";
    let position = 0;
    REGION_OPEN.lastIndex = 0;
    for (let match = REGION_OPEN.exec(html); match; match = REGION_OPEN.exec(html)) {
        if (match.index < position) continue; // nested inside a region already taken
        const name = match[1];
        const start = match.index + match[0].length;
        const tags = new RegExp(`<(/?)${name}\\b[^>]*>`, "gi");
        tags.lastIndex = start;
        let depth = 1;
        let end = -1;
        for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
            depth += tag[1] ? -1 : tag[0].endsWith("/>") ? 0 : 1;
            if (depth === 0) {
                end = tag.index;
                break;
            }
        }
        if (end < 0) throw new Error(`Unclosed <${name}> with data-raw-html`);
        skeleton += html.slice(position, start) + regionMarker(regions.length);
        regions.push(html.slice(start, end));
        position = end;
        REGION_OPEN.lastIndex = end;
    }
    return { skeleton: skeleton + html.slice(position), regions };
}

/** A region's tokens with all whitespace dropped: same tags and same characters, whatever the spacing. */
function looseTokens(region: string): string[] {
    const result: string[] = [];
    for (const token of tokenize(region)) {
        if (token.startsWith("<") || token.startsWith("RAW:")) result.push(token);
        else {
            const text = token.replace(/\s+/g, "");
            if (text !== "") result.push(text);
        }
    }
    return result;
}

function firstDifference(expected: string[], actual: string[]): string | null {
    const length = Math.max(expected.length, actual.length);
    for (let index = 0; index < length; index++) {
        if (expected[index] !== actual[index]) {
            return (
                `token ${index}: expected ${JSON.stringify(expected[index]?.slice(0, 80))}, ` +
                `got ${JSON.stringify(actual[index]?.slice(0, 80))}`
            );
        }
    }
    return null;
}

/** Throws unless the original page is safe to strip and the formatted page has the same DOM as the original. */
export function assertSameDom(original: string, formatted: string, file: string, jsonLD: string[] = []): void {
    const before = extractRegions(original);
    // The injected scripts are the intended differences; compare without them.
    const withoutAdded = formatted
        .replace(COOKIEBOT_DIALOG_SCRIPT, "")
        .replace(COOKIEBOT_FOCUS_SCRIPT, "")
        .replace(WHITESPACE_SCRIPT, "")
        .replace(GOOGLE_TAG_SCRIPT, "")
        .replace(COOKIEBOT_SCRIPT, "")
        .replace(COOKIEBOT_PRECONNECT, "");
    const after = extractRegions(jsonLD.reduce((html, block) => html.replace(block, ""), withoutAdded));

    for (const token of tokenize(before.skeleton)) {
        if (token.startsWith("<") || token.startsWith("RAW:")) continue;
        if (token.includes("\n")) {
            throw new Error(
                `${file}: the unformatted page has text with a newline outside a data-raw-html region ` +
                    `(${JSON.stringify(token.slice(0, 60))}); the whitespace script is not safe for it`,
            );
        }
    }

    const skeletonDifference = firstDifference(tokenize(before.skeleton), strippedTokens(after.skeleton));
    if (skeletonDifference) throw new Error(`${file}: formatting changed the page at ${skeletonDifference}`);

    if (before.regions.length !== after.regions.length) {
        throw new Error(`${file}: formatting changed the number of data-raw-html regions`);
    }
    before.regions.forEach((region, index) => {
        const difference = firstDifference(looseTokens(region), looseTokens(after.regions[index]));
        if (difference) throw new Error(`${file}: formatting changed a data-raw-html region at ${difference}`);
    });
}

/** Formats a region's HTML with whitespace-sensitive settings, so the page looks the same. */
async function formatRegion(region: string, indent: number): Promise<string> {
    const formatted = await format(region, {
        parser: "html",
        tabWidth: 4,
        useTabs: false,
        printWidth: Math.max(40, 120 - indent),
        htmlWhitespaceSensitivity: "css",
        bracketSameLine: true,
    });
    // Whitespace-sensitive formatting can leave a tag's closing `>` alone on a line (`</a\n>`). That
    // whitespace is inside the tag, so pulling the `>` back changes nothing in the DOM.
    return formatted.trim().replace(/\s*\n\s*>/g, ">");
}

/** Puts each formatted region back where its marker is. */
async function restoreRegions(formatted: string, regions: string[], file: string): Promise<string> {
    let result = formatted;
    for (let index = 0; index < regions.length; index++) {
        const marker = regionMarker(index);
        const markerAt = result.indexOf(marker);
        if (markerAt < 0) throw new Error(`${file}: lost the marker for region ${index}`);
        const attributeAt = result.lastIndexOf("data-raw-html", markerAt);
        const tagStart = result.lastIndexOf("<", attributeAt);
        const lineStart = result.lastIndexOf("\n", tagStart) + 1;
        const indent = tagStart - lineStart;
        const before = result.slice(0, markerAt).replace(/\s+$/, "");
        const after = result.slice(markerAt + marker.length).replace(/^\s+/, "");
        const inner = await formatRegion(regions[index], indent + 4);
        const pad = " ".repeat(indent);
        const body =
            inner.includes("\n") || before.length - lineStart + inner.length > 100
                ? "\n" +
                  inner
                      .split("\n")
                      .map((line) => (line ? `${pad}    ${line}` : line))
                      .join("\n") +
                  `\n${pad}`
                : inner;
        result = before + body + after;
    }
    return result;
}

/** Formats one built page and returns the new HTML. Throws if the DOM would change. */
export async function formatHtml(
    original: string,
    file: string,
    options: { jsonLD?: boolean | object[] } = {},
): Promise<string> {
    // 1. Write apostrophes and quotes as plain characters, then set aside the content React does not hydrate;
    // it is formatted separately, with its whitespace kept.
    const { skeleton, regions } = extractRegions(plainQuotes(original));

    // 2. Keep <noscript> byte for byte: React compares its text.
    const noscripts = skeleton.match(/<noscript>[\s\S]*?<\/noscript>/g) ?? [];
    let prepared = skeleton;
    noscripts.forEach((block, index) => {
        prepared = prepared.replace(block, `<i data-noscript="${index}"></i>`);
    });

    // 3. Protect spaces and newlines inside text, so Prettier cannot re-wrap paragraphs.
    prepared = prepared
        .split(/(<script\b[^>]*>[\s\S]*?<\/script(?:\s[^>]*)?>|<style\b[^>]*>[\s\S]*?<\/style(?:\s[^>]*)?>)/i)
        .map((part) =>
            /^<(script|style)/.test(part)
                ? part
                : part.replace(
                      />([^<>]+)</g,
                      (_, text: string) => `>${text.replaceAll(" ", TEXT_SPACE).replaceAll("\n", TEXT_NEWLINE)}<`,
                  ),
        )
        .join("");

    // 4. Format. `ignore` plus `bracketSameLine` keeps `>` on the line of the last attribute.
    let formatted = await format(prepared, {
        parser: "html",
        tabWidth: 4,
        useTabs: false,
        printWidth: 120,
        htmlWhitespaceSensitivity: "ignore",
        bracketSameLine: true,
    });

    // 5. Restore text, <noscript>, and the formatted regions.
    formatted = formatted.replaceAll(TEXT_SPACE, " ").replaceAll(TEXT_NEWLINE, "\n");
    noscripts.forEach((block, index) => {
        formatted = formatted.replace(new RegExp(`<i data-noscript="${index}"\\s*></i>`), () => block);
    });
    formatted = await restoreRegions(formatted, regions, file);

    // 6. Add the Cookiebot preconnect link, the Cookiebot script, and then the whitespace, focus, and dialog scripts first in <head>, glued to the next tag so they add no
    // whitespace of their own.
    if (!/<head>\s*/.test(formatted))
        throw new Error(`${file}: no <head> to add the Cookiebot and whitespace scripts to`);
    // Structured data blocks go between the Cookiebot script and the whitespace script, only where asked: `true`
    // is the home page's blocks (specs 090 and 091), and a list is the data of the blocks for a content page.
    const blocks = options.jsonLD === true ? HOME_JSON_LD : (options.jsonLD || []).map(renderJsonLD);
    const jsonLD = blocks.join("");
    formatted = formatted.replace(
        /<head>\s*/,
        () =>
            `<head>${COOKIEBOT_PRECONNECT}${COOKIEBOT_SCRIPT}${GOOGLE_TAG_SCRIPT}${jsonLD}${WHITESPACE_SCRIPT}${COOKIEBOT_FOCUS_SCRIPT}${COOKIEBOT_DIALOG_SCRIPT}`,
    );

    // 7. Prove the DOM is the same.
    assertSameDom(original, formatted, file, blocks);
    return formatted;
}

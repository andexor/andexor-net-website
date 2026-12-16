// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import { describe, expect, it } from "vitest";
import {
    COOKIEBOT_SCRIPT,
    GOOGLE_TAG_SCRIPT,
    WHITESPACE_SCRIPT,
    addPrivacyComments,
    formatHtml,
} from "../../scripts/format-html";
import organization from "../../src/lib/schema/organization.json";
import person from "../../src/lib/schema/ed.json";
import website from "../../src/lib/schema/website.json";
import webPage from "../../src/lib/schema/webpage.json";

// Spec 040: apostrophes and double quotes are written as the plain characters, not as the escapes React writes.
describe("plain quotes", () => {
    const ESCAPED_APOSTROPHE = "&#x27;";
    const page = (body: string) =>
        `<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/><title>T</title></head><body>${body}</body></html>`;

    it("shows plain apostrophes and quotes in a formatted page, with the same DOM", async () => {
        const output = await formatHtml(
            page(
                `<p>We${ESCAPED_APOSTROPHE}ll say &quot;hi&quot;</p><img src="/a.png" alt="it${ESCAPED_APOSTROPHE}s"/>`,
            ),
            "quotes.html",
        );
        expect(output).toContain(`We'll say "hi"`);
        expect(output).toContain(`alt="it's"`);
        expect(output).not.toContain(ESCAPED_APOSTROPHE);
        expect(output).not.toContain("&quot;");
    });
});

// Spec 083: the footer's two cookie links get a comment each, directly before the link.
describe("addPrivacyComments", () => {
    const PRIVACY = '<a href="#" class="an-footer__col-link">Privacy Settings</a>';
    const DO_NOT_SELL = '<a href="#" class="an-footer__legal-link">Do Not Sell or Share My Personal Information</a>';
    const page = (body: string) => `<html><head></head><body>${body}</body></html>`;
    const both = page(`<footer>${DO_NOT_SELL}<ul><li>${PRIVACY}</li></ul></footer>`);

    it("puts each comment directly before its link and changes nothing else", () => {
        expect(addPrivacyComments(both, "a.html")).toBe(
            page(`<footer><!-- For CCPA -->${DO_NOT_SELL}<ul><li><!-- For GDPR -->${PRIVACY}</li></ul></footer>`),
        );
    });

    it("leaves the same words in the framework's data scripts alone", () => {
        const withData = both.replace("</body>", '<script>self.__next_f.push([1,"Privacy Settings"])</script></body>');
        expect(addPrivacyComments(withData, "a.html")).toContain(
            '<script>self.__next_f.push([1,"Privacy Settings"])</script>',
        );
        expect(addPrivacyComments(withData, "a.html").match(/For GDPR/g)).toHaveLength(1);
    });

    it("stops the build, naming the page, when a link is missing or repeated", () => {
        expect(() => addPrivacyComments(page(DO_NOT_SELL), "missing.html")).toThrow("missing.html");
        expect(() => addPrivacyComments(page(`${DO_NOT_SELL}${PRIVACY}${PRIVACY}`), "twice.html")).toThrow(
            "twice.html",
        );
    });
});

// Spec 098: every page's head carries the Google tag right after the Cookiebot script, which stays first, and ahead of
// the structured data, whether or not a page has any.
describe("Google tag", () => {
    const page =
        '<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/><title>T</title></head><body><p>Hi</p></body></html>';

    it.each([
        ["a page with no structured data", undefined],
        ["the home page", true],
    ])("is after the Cookiebot script and before the structured data on %s", async (_name, jsonLD) => {
        const output = await formatHtml(page, "index.html", { jsonLD });
        const tag = output.indexOf(GOOGLE_TAG_SCRIPT);
        expect(tag).toBeGreaterThan(output.indexOf(COOKIEBOT_SCRIPT));
        expect(tag).toBeLessThan(output.indexOf(WHITESPACE_SCRIPT));
        if (jsonLD) expect(tag).toBeLessThan(output.indexOf('<script type="application/ld+json">'));
        expect(output.split(GOOGLE_TAG_SCRIPT).length - 1).toBe(1);
    });

    // Issue #155: no Google script may run before consent.
    it("holds every script until the visitor consents to statistics", () => {
        const scripts = GOOGLE_TAG_SCRIPT.match(/<script\b[^>]*>/gi) ?? [];
        expect(scripts.length).toBeGreaterThan(0);
        for (const open of scripts) {
            expect(open).toContain('type="text/plain"');
            expect(open).toContain('data-cookieconsent="statistics"');
        }
    });
});

// Spec 090: the home page's head carries the Organization structured data, between the Cookiebot script and the
// whitespace script, and only when the formatter is asked for it.
describe("organization structured data", () => {
    const JSON_LD_OPEN = '<script type="application/ld+json">';
    const page =
        '<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/><title>T</title></head><body><p>Hi</p></body></html>';
    const countBlocks = (html: string) => html.split(JSON_LD_OPEN).length - 1;

    it("adds the Organization and Person blocks after the Cookiebot script and before the whitespace script, with the source data", async () => {
        const output = await formatHtml(page, "index.html", { jsonLD: true });
        expect(countBlocks(output)).toBe(4);
        const [organizationBlock, personBlock, websiteBlock, webPageBlock] = output
            .split(JSON_LD_OPEN)
            .slice(1)
            .map((rest) => rest.slice(0, rest.indexOf("</script>")));
        expect(output.indexOf(COOKIEBOT_SCRIPT)).toBeLessThan(output.indexOf(JSON_LD_OPEN));
        expect(JSON.parse(organizationBlock)).toEqual(organization);
        expect(JSON.parse(personBlock)).toEqual(person);
        expect(JSON.parse(webPageBlock)).toEqual(webPage);
        expect(JSON.parse(websiteBlock)).toEqual(website);
        expect(output.indexOf(webPageBlock)).toBeLessThan(output.indexOf(WHITESPACE_SCRIPT));
    });

    it("adds no block when the option is not given, and the page still passes the DOM check", async () => {
        const output = await formatHtml(page, "about.html");
        expect(countBlocks(output)).toBe(0);
    });
});

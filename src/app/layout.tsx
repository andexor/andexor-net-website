// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ContactProvider } from "@/components/contact/ContactProvider";
import { CookiebotEscape } from "@/components/marketing/CookiebotEscape";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import "../styles/globals.css";
import organization from "@/lib/schema/organization.json";

// Spec 042: the stylesheet is imported above, so FontAwesome must not inject its own at runtime.
config.autoAddCss = false;

export const metadata: Metadata = {
    // Issue 165: relative canonical links resolve against the production address, also on a preview host.
    metadataBase: new URL(organization.url),
    // The home page's; a content page sets its own, and the not-found page none.
    alternates: { canonical: "/" },
    // The defaults are the home page's (specs 028, 029): the title and meta
    // description are both the headline text.
    // The not-found page and the content pages set their own.
    title: "Enterprise services for small business",
    description: "Enterprise services for small business",
    manifest: "/site.webmanifest",
    icons: {
        icon: [
            { url: "/favicon.ico" },
            { url: "/favicon.svg", type: "image/svg+xml" },
            { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
            { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
            { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
            { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
        ],
        apple: [{ url: "/apple-touch-icon.png" }],
    },
};

// FR-024: wait up to 3 seconds for the custom fonts to load before painting
// text in them; if they aren't ready in time, permanently commit to the
// system-font fallback for this page view (never swap later). This script
// must run before first paint, so it stays a plain inline <script>, not a
// deferred/async one. See src/styles/fonts.css for the CSS half of this.
const FONT_LOADER_SCRIPT = `
(function () {
    var docEl = document.documentElement;
    function decide(ready) {
        docEl.classList.add(ready ? "fonts-ready" : "fonts-fallback");
    }
    if (!("fonts" in document)) {
        decide(true);
        return;
    }
    var settled = false;
    function settle(ready) {
        if (settled) return;
        settled = true;
        decide(ready);
    }
    Promise.all([
        document.fonts.load('700 60px Play'),
        document.fonts.load('400 16px Play'),
        document.fonts.load('400 16px Roboto'),
        document.fonts.load('600 12px "Source Code Pro"'),
    ])
        .then(function () {
            settle(true);
        })
        .catch(function () {
            settle(false);
        });
    setTimeout(function () {
        settle(false);
    }, 3000);
})();
`;

// Preloaded so the browser fetches the fonts in parallel with the stylesheet
// instead of waiting for it to be parsed. Keep in step with src/styles/fonts.css.
const FONT_FILES = [
    "/static/fonts/play-400.woff2",
    "/static/fonts/play-700.woff2",
    "/static/fonts/roboto-variable.woff2",
    "/static/fonts/source-code-pro-variable.woff2",
];

export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="en">
            <head>
                <script dangerouslySetInnerHTML={{ __html: FONT_LOADER_SCRIPT }} />
                {FONT_FILES.map((file) => (
                    <link key={file} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={file} />
                ))}
                <noscript>
                    <style>{`body { visibility: visible !important; }`}</style>
                </noscript>
            </head>
            <body>
                <CookiebotEscape />
                <ContactProvider>{children}</ContactProvider>
            </body>
        </html>
    );
}

// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

export interface LogoProps {
    light?: boolean;
    size?: "default" | "hero";
    href?: string;
}

// The one logo lockup: mark plus the single-line "Andexor Network" wordmark
// (specs/003-logo-wordmark). With `href` it is a link; without, a plain block
// (the footer and the home page hero). It never links to `#top`
// (specs/008-no-top-links). The mark carries the alt text in LOGO_ALT
// (specs/059-logo-alt-text), so a screen reader says the name twice, as the owner asked.
export const LOGO_ALT = "Andexor Network logo";

export function Logo({ light = false, size = "default", href }: LogoProps) {
    const className = ["an-logo-lockup", light && "an-logo-lockup--light", size === "hero" && "an-logo-lockup--hero"]
        .filter(Boolean)
        .join(" ");
    const content = (
        <>
            {/* eslint-disable-next-line @next/next/no-img-element -- static image, no next/image optimization needed for static export */}
            <img src="/static/logo/andexor-logo-gold.png" alt={LOGO_ALT} className="an-logo-mark" />
            <span className="an-logo-wordmark">Andexor Network</span>
        </>
    );
    return href === undefined ? (
        <div className={className}>{content}</div>
    ) : (
        <a href={href} className={className}>
            {content}
        </a>
    );
}

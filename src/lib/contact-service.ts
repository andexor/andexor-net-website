// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

// Spec 087: the Contact Us form is delivered to the contact service, a web service in a separate repository.
// The request and answer the two sides agree on are in specs/087-contact-form-submit/contracts/contact-service.md.
// This is the only place in the site that spells the address out.

export interface ContactRequest {
    name: string;
    email: string;
    phone: string;
    website: string;
    help: string;
    // Spec 071: the path of the page that opened the popup, not entered by the visitor.
    sourcePath: string;
}

// Fully qualified, as the owner asked, so a local run also sends to the live service.
export const CONTACT_SERVICE_URL = "https://andexor.net/api/contact";

// Spec 097: the CI/CD pipeline deploys the same files to a Worker Preview (a *.workers.dev host) before production,
// so the choice cannot be made at build time. A page served from workers.dev sends to the contact service's own
// preview, which has its own database, and never to production.
export const CONTACT_SERVICE_PREVIEW_URL =
    "https://preview-andexor-net-website-contact-us.andexor.workers.dev/api/contact";

// The address for a page served from `hostname`. Everything that is not a Worker Preview (andexor.net, localhost) uses
// the live service.
export function contactServiceUrl(hostname: string): string {
    return hostname.endsWith(".workers.dev") ? CONTACT_SERVICE_PREVIEW_URL : CONTACT_SERVICE_URL;
}

// A request still unanswered after this long is treated as failed (spec 001 SC-003).
export const CONTACT_TIMEOUT_MS = 10_000;

// Posts one request. Resolves when the service answers 200; the body of the answer is never read. Rejects on any
// other status, when the request cannot be sent (network down, CORS refused), when `signal` aborts, and after
// CONTACT_TIMEOUT_MS.
export async function sendContactRequest(request: ContactRequest, signal?: AbortSignal): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONTACT_TIMEOUT_MS);
    const abortFromCaller = () => controller.abort();
    if (signal?.aborted) controller.abort();
    else signal?.addEventListener("abort", abortFromCaller);
    try {
        const response = await fetch(contactServiceUrl(window.location.hostname), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "omit",
            body: JSON.stringify(request),
            signal: controller.signal,
        });
        if (response.status !== 200) {
            throw new Error(`The contact service answered with status ${response.status}`);
        }
    } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abortFromCaller);
    }
}

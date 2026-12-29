// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Andexor Network, Inc.
// Author: Ed Jenkins <ed@andexor.net>

// The home page's WebPage structured data. A TypeScript file, not JSON like the others here, so that parts of it can be
// commented out. The logo's ImageObject is off (issue #170): to bring it back, uncomment the block and the four
// references to its @id, "https://andexor.net/#logo". The Organization block (organization.json) still names the logo.
const webPage = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": "https://andexor.net/#webpage",
            url: "https://andexor.net/",
            name: "Enterprise services for small business",
            isPartOf: {
                "@id": "https://andexor.net/#website",
            },
            // "primaryImageOfPage": {
            //     "@id": "https://andexor.net/#logo"
            // },
            // "image": {
            //     "@id": "https://andexor.net/#logo"
            // },
            description: "Enterprise services for small business",
            about: {
                "@id": "https://andexor.net/#organization",
            },
            breadcrumb: {
                "@id": "https://andexor.net/#breadcrumb",
            },
            inLanguage: "en",
            potentialAction: [
                {
                    "@type": "ReadAction",
                    target: ["https://andexor.net/"],
                },
            ],
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "@id": "https://andexor.net/#breadcrumb",
            itemListElement: [
                {
                    "@type": "ListItem",
                    position: 1,
                    name: "Home",
                },
            ],
        },
        {
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": "https://andexor.net/#organization",
            name: "Andexor Network",
            legalName: "Andexor Network, Inc.",
            url: "https://andexor.net/",
            // "logo": {
            //     "@id": "https://andexor.net/#logo"
            // },
            // "image": {
            //     "@id": "https://andexor.net/#logo"
            // },
            founder: {
                "@id": "https://andexor.net/#person",
            },
            sameAs: [
                "https://www.linkedin.com/company/andexor/",
                "https://x.com/andexor",
                "https://github.com/andexor",
            ],
        },
        // {
        //     "@context": "https://schema.org",
        //     "@type": "ImageObject",
        //     "@id": "https://andexor.net/#logo",
        //     "inLanguage": "en",
        //     "url": "https://andexor.net/static/logo/andexor-logo-gold.png",
        //     "contentUrl": "https://andexor.net/static/logo/andexor-logo-gold.png",
        //     "name": "Andexor Network logo",
        //     "caption": "Andexor Network",
        //     "description": "A single logic gate that merges the AND body with the XOR double-curve back, in solid Old Gold on a transparent background.",
        //     "encodingFormat": "image/png",
        //     "width": 256,
        //     "height": 256,
        //     "representativeOfPage": true,
        //     "dateCreated": "2026-09-28",
        //     "dateModified": "2026-09-28",
        //     "creator": {
        //         "@id": "https://andexor.net/#organization"
        //     },
        //     "copyrightHolder": {
        //         "@id": "https://andexor.net/#organization"
        //     },
        //     "creditText": "Andexor Network, Inc.",
        //     "copyrightNotice": "© 2026 Andexor Network, Inc. All rights reserved.",
        //     "copyrightYear": 2026
        // },
        {
            "@context": "https://schema.org",
            "@type": "Person",
            "@id": "https://andexor.net/#person",
            name: "Ed Jenkins",
            jobTitle: "CEO",
            url: "https://www.linkedin.com/in/ejenkins/",
            worksFor: {
                "@id": "https://andexor.net/#organization",
            },
            sameAs: ["https://www.linkedin.com/in/ejenkins/", "https://github.com/ejenkins"],
        },
    ],
};

export default webPage;

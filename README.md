# My Personal Site

Welcome to my personal website! This space is dedicated to sharing my daily routines, the products I love and use, and appreciation of nature. I hope you find something here that inspires or assists you. Live long and prosper (LLAP).

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->
**Table of Contents**  *generated with [DocToc](https://github.com/thlorenz/doctoc)*

- [About the Site](#about-the-site)
- [Features](#features)
- [Technologies Used](#technologies-used)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
- [License](#license)

<!-- END doctoc generated TOC please keep comment here to allow auto update -->

## About the Site

This site serves as a personal blog where I document:

- **Daily Routine**: Insights into my habits and practices that help me stay productive and balanced.
- **Products**: Honest reviews and links to products I personally use and recommend.
- **Nature**: Stories, experiences, and reflections on the natural world.

Some of the product links are affiliate links. This means I may earn a small commission if you make a purchase through these links, at no additional cost to you. Your support helps keep this site running.

## Features

- **Responsive Design**: Optimized for viewing on any device.
- **Markdown Content**: Easy-to-read and consistent formatting.
- **Floating Table of Contents**: Quick navigation through posts.
- **Stylish Links**: Modern and readable hyperlink styling.
- **Affiliate Links**: Integrated seamlessly and transparently.

## Technologies Used

- **[Hugo](https://gohugo.io/)**: Static site generator for fast and reliable performance.
- **Markdown**: Simplifies content creation and editing.
- **HTML5 & CSS3**: Modern web standards for structure and styling.
- **[Cloudflare Pages](https://pages.cloudflare.com/)**: Hosting platform for deploying the static site.

## Getting Started

If you'd like to run the site locally or explore the code, follow these steps:

### Prerequisites

- **Git**: For cloning the repository.
- **Hugo**: Installed on your local machine. [Installation Guide](https://gohugo.io/getting-started/installing/)

### Installation

1. **Clone the Repository**

    ```sh
    git clone https://github.com/keegoidllc/keegoid.com.git
    ```

1. **Run the Hugo server in development mode**

    ```sh
    hugo server
    ```

    ```sh
    # build drafts
    hugo server -D
    ```

## License

- **Website code and associated software documentation**: [MIT](./LICENSE); its copyright and permission notice remain unchanged.
- **Current service descriptions and new original business content**: offered with rights reserved from the first publication of the clarified October 12, 2026 notice, where Keegoid holds copyright, unless separately licensed. Current pages make no new CC offer.
- **Historical permissions**: any permissions validly granted under earlier MIT/CC licenses remain unaffected. The Keegoid © 2024 attribution and [CC BY-NC-ND 4.0 text](./CONTENT_LICENSE) remain available as part of that record; this is not a new blanket CC offer. Previously licensed material does not become exclusively reserved when reused.
- **Paid/client materials**: actual agreed terms govern where defined; the footer does not create customer-use terms.
- **Third-party material**: retains its own licenses and notices.

The [public summary](https://keegoid.com/terms/licensing/) is brief. [LICENSING.md](./LICENSING.md) retains scope and history, including the earlier published snapshots.

`content_offer` describes the current offer, not historical licensing status. Business pages use `reserved` subject to earlier valid permissions; the homepage and unchanged older personal post use `historical-only`, making no new license offer. Missing/unknown values fail the build rather than silently granting permission. This metadata never withdraws earlier valid grants.

---

**Note**: This repository is intended as a template for building your own site. Please replace the content with your own.

## Homepage and blog publishing

Edit the promises, examples and service choices in `content/_index.md` and `content/_index.es.md`. Daily and Front Desk lead both homepages. Edit the five linked outcomes in `data/home.toml`. The detailed guide comparison expands below them. The scripted Guilt-Free IT example shows three routine conversations before a request for a Saturday call. Edit the conversations and owner choices in the homepage’s `delegation` section. Computer care highlights the existing annual terms.

The shared menu in `layouts/partials/header.html` uses labels from `i18n/` and the same guide destinations as the homepage and comparison tables. Edit the guide targets in `layouts/partials/guide-links.html`. Keep the homepage sections and menu in the same release. Both account pages use native disclosures and stay script-free.

A normal build links directly to the free PDF pages at `/daily/`, `/front-desk/` and `/show-sell/` and their `/es/` translations. The homepage, navigation, pricing and comparison tables share those destinations. The downloads need no signup. The paid guide section uses one-time USD prices from `data/guide_prices.toml` for both editions. Questions still open an email draft. The optional email form requests one launch notice for the selected guide in the page language. It works without JavaScript and is independent of newsletter subscriptions and consulting checkout.

Only `/api/guide-notices` runs a Pages Function. Apply `migrations/0001_guide_notices.sql` to the two dedicated D1 databases. Bind `keegoid-guide-notices-production` as `GUIDE_NOTICES` in production and `keegoid-guide-notices-preview` as `GUIDE_NOTICES_PREVIEW` in preview. Use only reserved test addresses on preview. A static Hugo server cannot save requests. Deploying the site never sends notices. See [launch instructions](docs/guide-launch.md) for withdrawals, earlier email requests and the separate release command.

When a worksheet changes in `static/downloads/`, update its primary preview in `assets/images/guides/`. An optional private Hugo config can set `params.guideSignups.en` and `params.guideSignups.es` for `daily`, `front-desk` and `show-sell` to test the local signup flows. Keep the config and review builds outside this repo.

Pricing lives at `/pricing/` and `/es/precios/`. The services section permalinks move only the indexes. Keep exact 301 redirects for `/services/` and `/es/servicios/` in `static/_redirects` and preserve individual service URLs. Pricing and the comparison table on the homepage and each guide page all use the one-time prices in `data/guide_prices.toml`. Each guide includes both editions. Each Pricing row links to its main free PDF and its optional launch notice form. The homepage’s business section, the AI consulting page and Pricing use the same initial purchase links as the service pages. AI for Quotes ($125) and the Business AI Assessment ($250) have distinct Stripe products, prices and payment links in `data/service_links.json`. Only the optional $500 Workflow Implementation & Training service uses a shared checkout via `follow_up_service`. Keep that purchase on the service detail pages after written agreement. Computer care, backups and custom projects start with an inquiry. Show monthly computer care and backup rates with the annual offer from `annual_paid_months`. Keep annual totals in the computer care terms. Backblaze sets and bills its own prices. Both personal assessment URLs and terms still work for existing customers. The `unlisted` flag removes the offer from service navigation and the pricing catalog.

Keep the one-time price under each free homepage action in sync with the other offers through `data/guide_prices.toml`. The free PDF remains the primary action.

Daily and Front Desk show the film series below the guide offer. Daily lists its published films. Front Desk says its films are coming soon until the first one is published. Only add approved, public, translated episode pages with verified playback links. Keep video files out of the site repository. Include the findings or demonstration, limitations and sources on the episode page. Watching a film requires no purchase or signup.

Set `film_guide = "daily"` on both translations to list an episode on Daily and Longevity, Reconsidered. The film page is written for that series, so a Keegoid Tech film on Front Desk needs its own page layout first. See `docs/films.md`. The shared list uses the page title and date, newest first. Never put private review material in the build.

The Spanish homepage is at `/es/`. Hugo pairs translations by source filename. Spanish slugs and section permalinks produce `/es/ia/`, `/es/precios/` and `/es/condiciones/`. Keep English and Spanish scope, prices, terms and `i18n/` strings in sync. Publish a matching translation for every indexable page and register both paths in the sitemap test. Posts are at `/es/#posts` and licensing at `/es/condiciones/licencias/`.

The account pages at `/account/` and `/es/cuenta/` are excluded from search and use one public Stripe login. Keep the privacy headers in sync. Computer care and autopay are served separately on exact paths without a trailing slash. Spanish links set `#es` in the browser. The original reports, authorization text and some Stripe content can remain in English. Do not embed customer records or session URLs in Hugo.

Spanish service inquiries open email with an `[ES]` subject. Confirm the live session or support language before accepting payment. The Spanish pages describe live delivery in English. Keep Stripe checkout and the follow-up purchase shortcode on the English pages only. For a 90-day pilot, compare aggregate visits by service path with new, qualified inquiries and collected sales. Separate existing-client requests and renewals. Subtract refunds, fees and direct costs, then compare contribution per hour including translation, review and support. Keep customer details and business results out of this repository.

Preserve `/es/longevity/` and the original `/es/terms/longevity/` address. Newsletter email defaults to English. Keep the complete free samples and the same correction and privacy commitments in both languages. Keep private drafts, member material and review exports out of this public repository.

The Posts section at `/#posts` links to dated posts and a pinned introduction. Mark one post `pinned = true`. Any additional pinned posts stay in the feed. Demo posts are excluded before pagination. Use `draft = true` for unpublished writing. Give each new editorial post a permanent HTML route with `outputs = ["HTML"]`. Keep its title and slug stable. Set `linkTitle` for a shorter title in Posts and set `content_offer` according to the licensing policy. Keep disclosures with the full article.

Build with `hugo`, then run `node --test scripts/*.test.mjs`. Set `KEEGOID_PUBLIC_DIR` for a custom Hugo destination.

For navigation and service layout changes, run `KEEGOID_VERIFY_LAYOUT=1 node --test scripts/*.test.mjs` with Chrome and the `playwright` Node module available. This optional check renders local Hugo output at phone, tablet and desktop widths in both languages. It checks keyboard navigation, mobile menus, script-free account links, spacing beside prices, overlapping sections and horizontal overflow.

The Red Rising affiliate destination and existing tag are recorded in `data/affiliate_links.toml`. The tag was verified from the prior site's short-link redirect; no Amazon account settings changed. A disclosure appears near the beginning of the post and the footnote labels the Amazon link “paid link.” Qualifying purchases may earn commission; clicks alone do not. [Amazon's official disclosure guidance](https://affiliate-program.amazon.com/help/node/topic/GHQNZAU6669EZS98) and [Operating Agreement](https://affiliate-program.amazon.com/help/operating/agreement) provide the source requirements. Add the `amazon-disclosure` shortcode whenever using the `amazon-book` shortcode.

The colored-pencil Olympic Peninsula drawings are original generated assets in `assets/images/olympic/`. Hugo serves responsive WebP derivatives; the source JPEGs are not loaded by the browser. A service page picks its scene with `landscape_art = "<name>"` in front matter (the file name without `.jpg`). The landing pages use the home-scene partial for responsive illustrations. Other pages retain the Lake Crescent footer band. The social card in `layouts/partials/head.html` combines the Hood Canal drawing and the Keegoid logo.

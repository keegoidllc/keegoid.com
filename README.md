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
    git clone https://github.com/keegoid/keegoid.com.git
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

## Blog publishing

The homepage shows the full “Choose your starting point” service overview first, pins the introductory post below it, then shows editorial posts newest first with pagination. A contact panel at the bottom welcomes open-ended goals using the existing business email route. The syntax-highlighting specimen remains in source with `demo = true`; demo posts are excluded before pagination. Technical subject matter alone never excludes a post. Keep one introductory post marked `pinned = true`; additional pinned posts remain in the dated feed rather than disappearing. use `draft = true` for unpublished writing. Give each new editorial post a permanent HTML route with `outputs = ["HTML"]`, and keep its title and slug stable. Share that permalink: fragment links in a paginated article index point into the current list and can move as new posts are added. There were no existing genuine editorial posts in this checkout; the excluded formatting specimen remains in source. Start body headings at `##`; the feed renderer adjusts their level beneath each article title. Set explicit `content_offer` according to the licensing policy.

The Red Rising affiliate destination and existing tag are recorded in `data/affiliate_links.toml`. The tag was verified from the prior site's short-link redirect; no Amazon account settings changed. A disclosure appears near the beginning of the post and the footnote labels the Amazon link “paid link.” Qualifying purchases may earn commission; clicks alone do not. [Amazon's official disclosure guidance](https://affiliate-program.amazon.com/help/node/topic/GHQNZAU6669EZS98) and [Operating Agreement](https://affiliate-program.amazon.com/help/operating/agreement) provide the source requirements. Add the `amazon-disclosure` shortcode whenever using the `amazon-book` shortcode.

The colored-pencil Olympic Peninsula drawings are original generated assets in `assets/images/olympic/`. Hugo serves responsive WebP derivatives; the source JPEGs are not loaded by the browser. A service page picks its scene with `landscape_art = "<name>"` in front matter (the file name without `.jpg`). Posts carry no art, so the homepage feed stays a clean run of posts and dividers. The homepage hero, footer band, sprig dividers and the default social card (built in `layouts/partials/head.html` from the Hood Canal drawing and `assets/images/brand/keegoid-logo-1620.png`) use the same set.

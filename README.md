# shopify-policy-pages-checker

A zero-dependency CLI that reads a Shopify store's policy pages (refund, privacy, terms of service, shipping, contact information) and tells you what a shopper, or a payment reviewer, would trip over: a policy that is not published, a page still full of `[Your Company Name]` template text, a "refund policy" that is a single sentence, and the practical details most stores forget to write down.

**Not sure the rest of your store is in order?** [Run the free audit](https://audit.ecomswiftllc.com/?utm_source=github&utm_medium=repo&utm_campaign=shopify-policy-pages-checker) - it checks SEO, speed, CRO and AI-visibility signals on a live store in about a minute.

## Why this exists

Policy pages are the last thing anyone writes and the first thing a cautious buyer reads. A shopper deciding whether to trust a store they have never heard of goes to the footer, opens the refund policy and looks for three things: how long they have, how to start a return, and who pays for the postage. Stores that paste in a template and never finish it, or leave a policy unpublished, lose that sale quietly.

The mistakes are mechanical and easy to find, which is what this tool is for: it fetches the five `/policies/` pages from the live store (six read-only requests, home page included), strips the theme around them and checks the text.

## Example output

A local mock store with planted problems ships in [`samples/`](samples/) so you can try it without touching a real shop (`node samples/mock-store.js` in one terminal, `node bin/spp.js check http://127.0.0.1:8787` in another):

```
127.0.0.1:8787: 4 of 5 policy pages published and read: refund-policy (19 words), privacy-policy (88 words), terms-of-service (88 words), shipping-policy (61 words)

Policy check

[ERROR] Refund policy: has only 19 words of content. A published policy this short is a stub; a buyer reads it as "no policy".
[ERROR] Refund policy: still contains template filler: "lorem ipsum" filler text ("Lorem ipsum"); a [bracketed placeholder] ("[Your Company Name]"); "your company name" ("Your Company Name"); an example.com address ("example.com"); a placeholder email address ("your-email@"). Replace it with your real details.
[ERROR] Contact information: is linked from the home page but the link leads to a 404. Visitors hit a dead end.
[WARN ] Privacy policy: is short (88 words, under the 250 this kind of page usually has). Short is fine if it is complete; see the notes for what may be missing.
[WARN ] Privacy policy: mentions a .myshopify.com address. Use your primary domain, which is what customers know.
[WARN ] Privacy policy: does not mention cookies. A Shopify storefront sets them, and several privacy laws expect them to be disclosed.
[WARN ] Privacy policy: does not mention customer rights (access, deletion, opt-out). Check which privacy laws apply to the markets you sell into.
[WARN ] Terms of service: does not name the governing law or jurisdiction.
[WARN ] Shipping policy: does not mention order processing or handling time, the days before an order ships.
[WARN ] Shipping policy: does not give delivery times (for example "3-5 business days").
[WARN ] Policies: the privacy-policy and terms-of-service pages have identical text. One of them was probably pasted into both.
[WARN ] Home page: does not link to terms of service, shipping policy, though they are published. Add them to the footer menu.
[INFO ] Privacy policy: says it was last updated in 2021. Check it still matches how you operate today.
[INFO ] Contact information: is not published (404 at /policies/contact-information). Optional, but a visible way to contact you reassures first-time buyers.
[INFO ] Policies: a free-mail address is published (owner.store@gmail.com). A mailbox on your own domain looks more established to a first-time buyer.
... (the remaining lines are in the tool's full output)

3 error(s), 11 warning(s), 6 info
```

`node samples/mock-store.js --good` serves a store whose policies are complete; it exits `0` with `No findings.`

## Features

- **Published or not.** A missing refund, privacy or terms page is an error, a missing shipping page a warning, and contact information is optional (info). A policy linked from your footer that answers 404 is an error.
- **Template filler.** `lorem ipsum`, `[Your Company Name]`-style brackets, unrendered `{{ tags }}`, "insert ... here", `example.com` and `your-email@` addresses, `TBD`. Listed once per policy.
- **Stubs and thin pages.** Under 40 words is an error; under a typical length for that kind of page (about 100 words for returns, 250 for privacy) is a warning, with the notes below saying what is actually missing.
- **What each policy should answer.** Keyword checks per policy, so a short page that covers the ground passes and a long page that never states a number does not:
  - *Refund:* a return window, how to start a return, who pays return shipping, item condition and exclusions, how and when the money comes back.
  - *Shipping:* processing time, delivery times, where you ship, what it costs.
  - *Privacy:* cookies, a contact route for privacy requests, customer rights (access, deletion, opt-out), who receives the data.
  - *Terms:* governing law, liability and warranty language, a contact route.
  - *Contact:* at least one of an email, a phone number or a street address.
- **Cross-policy checks.** Two policies with identical text, a `.myshopify.com` address left in the copy, a "last updated" year two or more years old, email addresses on different domains, a free-mail address published as the store contact.
- **Footer links.** Published policies that the home page does not link to.
- **CI-friendly.** Exit `0` clean, `1` on errors (or warnings with `--strict`), `2` if the tool could not run. `--json` for machine-readable output.

## Installation

Needs Node 18 or newer. No `npm install` step: there are no dependencies.

```bash
git clone https://github.com/EcomswiftLLC/shopify-policy-pages-checker.git
cd shopify-policy-pages-checker
node bin/spp.js --help
```

Optionally `npm link` to get an `spp` command on your path.

## Usage

```bash
# check a live store (use the primary domain)
node bin/spp.js check your-store.com

# CI: fail on warnings too, machine-readable output
node bin/spp.js check your-store.com --strict --json

# be gentle with a slow store
node bin/spp.js check your-store.com --timeout 30000 --delay 500
```

It makes six `GET` requests: the home page and `/policies/refund-policy`, `/privacy-policy`, `/terms-of-service`, `/shipping-policy` and `/contact-information`. Nothing is sent to the store and nothing is changed.

## Fixing what it finds

| You see | What to do |
| --- | --- |
| `is not published` | In the Shopify admin go to **Settings > Policies**, write the policy (or use **Create from template** as a starting point) and save. Shopify serves it at `/policies/<name>`. |
| `still contains template filler` | Open the policy in **Settings > Policies** and replace every bracket, placeholder email and "your company name" with the real thing. Search the text for `[`, `{{` and `example`. |
| `does not state a return window` | Say it with a number: "30 days from the day the order is delivered". Or say plainly that sales are final. |
| `does not say how to start a return` | Give an email address, a form or a returns portal link, and what to put in the message (order number). |
| `does not link to ... though published` | **Online Store > Navigation > Footer menu**: add the policy pages. |
| `identical text` | One policy was pasted into two boxes. Rewrite the second. |
| `mentions a .myshopify.com address` | Replace it with your primary domain and a mailbox on it. |

The wording for these pages is a business and, depending on where you sell, legal decision. The tool checks that the practical questions are answered, not that the answers are right for you.

## What it does NOT do

- **It is not legal advice and does not check legal compliance.** It cannot tell you whether your privacy policy satisfies the GDPR, the CCPA or any other law, or whether your terms are enforceable. A keyword hit means a topic is mentioned, not that it is handled correctly. Have a lawyer review anything you rely on.
- **Keyword checks are heuristics.** A policy that says "you have a month" instead of "30 days" will be flagged for the missing window; one that mentions the word "cookies" in an unhelpful sentence will pass. Treat findings as prompts to read your own page.
- **It reads the HTML the server sends.** A headless or JavaScript-rendered storefront whose policy text arrives after load is reported as "could not be read", not checked. A footer built by JavaScript hides its links from the "not linked from the home page" check.
- **It only knows English text well.** The keyword checks are written for English-language policies. Findings on other languages will be noisy; the "published, stub, filler and identical text" checks still work.
- **It checks `/policies/` pages only.** A returns policy kept on a custom page such as `/pages/returns` is not read. If your `/policies/refund-policy` redirects there, the redirect is followed and noted.
- **It does not check checkout, payment or app-provided policies**, and cannot see whether the same text is shown at checkout.
- **It does not edit anything.** It makes read-only requests and changes nothing in your store.

## FAQ

**Is it safe to run on a live store?** It makes six ordinary page requests. Use `--delay` if you want it gentler.

**A policy I wrote is flagged "short". Is that wrong?** Possibly. Short is fine for a store with a simple policy; the length warning is a prompt. Read the notes that follow it: if none of the content notes appear, the page covers the ground.

**Why does a free-mail address get an info note?** It is only an observation: buyers, and some payment reviewers, read a mailbox on your own domain as a sign of an established business. It never changes the exit code.

**Why is a missing contact-information page only info?** It is optional in Shopify, and many stores publish a Contact page instead. The tool does not read that page; see above.

## Related Shopify tools

Also from Ecom Swift LLC:

- [shopify-link-checker](https://github.com/Ecom-Swift-LLC/shopify-link-checker) finds broken and redirecting links, including the footer links to these policies.
- [shopify-robots-txt-auditor](https://github.com/Ecom-Swift-LLC/shopify-robots-txt-auditor) and [shopify-sitemap-auditor](https://github.com/Ecom-Swift-LLC/shopify-sitemap-auditor) cover what search engines are allowed to see and index.
- [shopify-product-feed-validator](https://github.com/EcomswiftLLC/shopify-product-feed-validator) checks a Google Merchant Center feed before you upload it.
- [shopify-structured-data-validator](https://github.com/Ecom-Swift-LLC/shopify-structured-data-validator) checks product-page JSON-LD.
- [shopify-ai-shopping-readiness](https://github.com/Ecom-Swift-LLC/shopify-ai-shopping-readiness) checks how AI shopping assistants read your catalogue.
- [shopify-store-audit-toolkit](https://github.com/EcomswiftLLC/shopify-store-audit-toolkit) is the wider SEO and store audit toolkit.
- [shopify-cro-playbook](https://github.com/EcomswiftLLC/shopify-cro-playbook) is the written conversion checklist, trust signals included.

## Run it against your own store

Policy pages are one trust signal among many. If this turned up a lot, the [free store audit](https://audit.ecomswiftllc.com/?utm_source=github&utm_medium=repo&utm_campaign=shopify-policy-pages-checker) looks at the rest in the same pass: SEO, page speed, conversion and how AI shopping assistants read your catalogue.

## Contributing

Issues and PRs welcome, especially a real policy page this tool got wrong (a false positive or a miss), with the text attached after removing anything private. Run the suite with `npm test` (plain `node --test`, no test framework dependency; the CLI tests run against the local mock store in `samples/`) and add a case for any new rule.

## Roadmap

- Read a custom `/pages/` URL you name (for stores that keep returns on a normal page)
- Optional keyword lists for other languages
- `--baseline` to snapshot findings and report only what is new since the last run

## License

MIT, Ecom Swift LLC. See [LICENSE](LICENSE).

## Need help?

We build Shopify themes, storefronts and automation for a living. If a check here turned up something you would rather have fixed than DIY, or you want a second pair of eyes on your store generally:

- **Free store audit** (SEO + speed + CRO + AI visibility, one report): [audit.ecomswiftllc.com](https://audit.ecomswiftllc.com/?utm_source=github&utm_medium=repo&utm_campaign=shopify-policy-pages-checker)
- **More free tools**: [ecomswiftllc.com/free-tools](https://www.ecomswiftllc.com/free-tools)
- **Shopify Partner Directory**: [shopify.com/partners/directory/partner/waowy](https://www.shopify.com/partners/directory/partner/waowy)
- **Website**: [ecomswiftllc.com](https://www.ecomswiftllc.com)

---

Built because the same few policy problems keep turning up on store audits: a refund page that is still the template, a privacy policy pasted into the terms box, and a footer that never links to either. Free and complete, no catch.

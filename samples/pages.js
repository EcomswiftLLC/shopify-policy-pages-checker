'use strict';

// Fixture storefront pages for the demo server and the tests. "good" is a store
// whose policies cover the usual ground; "bad" plants the mistakes spp looks for.

const ALL = ['refund-policy', 'privacy-policy', 'terms-of-service', 'shipping-policy', 'contact-information'];

function shell(title, body, footerLinks) {
  const footer = footerLinks
    .map((s) => '<li><a href="/policies/' + s + '">' + s.replace(/-/g, ' ') + '</a></li>')
    .join('');
  return '<!doctype html><html lang="en"><head><title>' + title + '</title><script>var x = "a refund within 99 days";</script></head><body>' +
    '<header><nav><a href="/">Home</a><a href="/collections/all">Shop</a></nav></header>' +
    '<main>' + body + '</main><footer><ul>' + footer + '</ul><p>(c) Example Goods</p></footer></body></html>';
}

function policy(title, paras, footerLinks) {
  return shell(title, '<div class="shopify-policy__container"><h1 class="shopify-policy__title">' + title + '</h1>' +
    '<div class="shopify-policy__body"><div class="rte">' + paras.map((p) => '<p>' + p + '</p>').join('') + '</div></div></div>', footerLinks);
}

const GOOD = {
  'refund-policy': ['Returns', [
    'You can return any unused item in its original packaging within 30 days of delivery for a full refund. Items that are worn, washed or damaged cannot be returned, and final sale items are marked on the product page.',
    'To start a return, email returns@examplegoods.com with your order number. We reply within one business day with a prepaid return label, so returns are free inside the United States. Customers elsewhere pay for return shipping.',
    'Once we receive your parcel we inspect it, then refund the original payment method within 5 business days. Your bank may take a few more days to show it. If you would rather exchange an item, tell us in the same email.',
  ]],
  'shipping-policy': ['Shipping', [
    'Orders are processed within 1-2 business days. You will receive an email with tracking when your order ships.',
    'We ship to the United States, Canada and the United Kingdom. Standard delivery takes 3-5 business days in the United States and 7-12 business days elsewhere. Shipping costs are calculated at checkout, and orders over $75 ship free.',
  ]],
  'privacy-policy': ['Privacy policy', [
    'Last updated March 3, 2026. This policy explains what personal information Example Goods collects when you visit examplegoods.com or place an order, why we collect it and who we share it with.',
    'We collect the details you give us at checkout (name, email, shipping and billing address, phone number) and technical data such as your IP address, device and the pages you view. We use cookies and similar tools to keep your cart, remember your preferences and measure how the store is used with analytics.',
    'We share information only with service providers who help us run the store: Shopify, which hosts it, our payment processors, our shipping carriers and our email provider. These third parties may only use your data to provide their service to us. We do not sell your personal information.',
    'You can ask to access the personal information we hold about you, to correct it or to delete it, and you can opt out of marketing emails at any time with the unsubscribe link. Depending on where you live, privacy laws such as the GDPR and the CCPA give you further rights, including the right to data portability and to object to processing.',
    'We keep order records for as long as the law requires for tax and accounting. If we change this policy we will post the new version here. To exercise your rights or ask a question, email privacy@examplegoods.com and we will answer within 30 days.',
    'Our store is hosted on Shopify, and your data is stored on Shopify servers in line with their own privacy practices, which you can read on their website. Payment card details are handled by the payment processor and never stored by us. Our analytics tools collect anonymous usage data to help us improve the shop, and you can block them with your browser settings.',
  ]],
  'terms-of-service': ['Terms of service', [
    'These terms govern your use of examplegoods.com and any purchase you make from Example Goods. By using the store you agree to them. If you do not agree, please do not use the store.',
    'Prices, descriptions and availability can change without notice. We may refuse or cancel an order, for example when a product is mispriced or out of stock, and we will refund you in full if we do. You agree to provide accurate billing and shipping information.',
    'Everything on this site, including text, images and logos, belongs to Example Goods and may not be used without our written permission. You agree not to misuse the site, attempt to break it or use it for anything unlawful.',
    'Products are provided as is, and to the extent the law allows, we are not liable for indirect or consequential losses arising from your use of the site or our products. Nothing in these terms limits rights that the law gives you as a consumer.',
    'These terms are governed by the laws of the State of Delaware, and any dispute will be heard in its courts. We may update these terms, and the version on this page is the one that applies. Questions? Email hello@examplegoods.com.',
  ]],
  'contact-information': ['Contact information', [
    'Questions about an order or a product? Email us at hello@examplegoods.com or call +1 555 010 2030, Monday to Friday, 9am to 5pm Eastern. Our address is 120 Market Street, Wilmington, DE 19801.',
  ]],
};

const STALE = 'We collect your name and email at checkout. We keep them safe. If you want anything, email owner.store@gmail.com. Our admin lives at examplegoods.myshopify.com, and this page was last updated March 3, 2021. We collect your details when you order, store them securely and use them only to run the shop, send you what you bought and answer questions you send us, and we do not pass them on to anyone who does not need them for that purpose, which keeps things simple for everyone who shops with us.';

const BAD = {
  'refund-policy': ['Refund policy', [
    'Thanks for shopping at [Your Company Name]. Lorem ipsum dolor sit amet, we accept returns. Contact us at your-email@example.com.',
  ]],
  'shipping-policy': ['Shipping policy', [
    'We ship things. Packages go out when they go out and we do our best to make sure they arrive, and you will hear from us if there is a problem with your parcel at any point.',
    'Questions about your parcel? Message us on the store contact form and someone from the team will help you find out where it is.',
  ]],
  'privacy-policy': ['Privacy policy', [STALE]],
  'terms-of-service': ['Terms of service', [STALE]],
};

function pageFor(variant, slug) {
  const table = variant === 'good' ? GOOD : BAD;
  const p = table[slug];
  return p ? policy(p[0], p[1], variant === 'good' ? ALL : ['refund-policy', 'privacy-policy']) : null;
}

function homeFor(variant) {
  const links = variant === 'good' ? ALL : ['refund-policy', 'privacy-policy', 'contact-information'];
  return shell('Example Goods', '<h1>Example Goods</h1><a href="/collections/all">Shop</a>', links);
}

module.exports = { pageFor, homeFor };

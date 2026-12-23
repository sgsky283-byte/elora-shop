# ELORA SHOP — New Website

This is the new ELORA storefront, separate from the previous UI. It uses Firebase project configuration from firebase-config.js.

## Pages
- index.html: storefront, search, categories, cart and initial checkout flow
- product.html: product detail
- admin.html: single-admin product and order panel

## Required before public launch
1. Publish Firestore rules and Storage rules from this branch to the Firebase project.
2. Confirm Firebase Authentication Email/Password is enabled and authorized domain includes the deployed domain.
3. Card-to-card is the only enabled checkout method for the current phase. Card number and holder are editable by the admin under shipping/store settings. Orders remain unpaid until the admin manually verifies the transfer and changes the order status to paid.
4. Online gateway and installment payments remain disabled until the owner supplies the final provider and payment workflow.
4. Configure postal workflow and customer notifications before promising tracking/SMS features.
5. Enable GitHub Pages for branch elora-new, folder / (root), or connect this branch to another static host.

Admin UID is configured as 8HKNXCaTDzPBsUrocjqoB6R6jqw2.

## Current additions
- Editable storefront content for About, purchase rules, shipping, and contact.
- Card-to-card checkout information is read from the admin's store settings and is not stored in customer order records.
- Customer accounts can save a private default delivery address.
- Admin dashboard loads its data after verifying the single admin UID.
- Customer notification updates are restricted to the read flag.
- GitHub Actions checks JavaScript syntax on pushes to `elora-new`.

## Important launch checks
- Confirm the cardholder has authorized public display of the transfer details.
- Verify Firebase Auth, Firestore and Storage rules in the live Firebase project.
- Run a complete test order and manually confirm the payment approval + tracking flow before public promotion.
- GitHub Pages is not enabled by this repository commit alone; its Pages source still needs to be configured in repository settings.

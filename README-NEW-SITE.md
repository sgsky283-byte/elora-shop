# ELORA SHOP — New Website

This is the new ELORA storefront, separate from the previous UI. It uses Firebase project configuration from firebase-config.js.

## Pages
- index.html: storefront, search, categories, cart and initial checkout flow
- product.html: product detail
- admin.html: single-admin product and order panel

## Required before public launch
1. Publish Firestore rules and Storage rules from this branch to the Firebase project.
2. Confirm Firebase Authentication Email/Password is enabled and authorized domain includes the deployed domain.
3. Configure and test a real payment gateway before accepting online payments. Checkout currently records an unpaid order only.
4. Configure postal workflow and customer notifications before promising tracking/SMS features.
5. Enable GitHub Pages for branch elora-new, folder / (root), or connect this branch to another static host.

Admin UID is configured as 8HKNXCaTDzPBsUrocjqoB6R6jqw2.

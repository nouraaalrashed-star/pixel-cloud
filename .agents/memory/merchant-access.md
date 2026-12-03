---
name: Merchant access boundaries
description: Why merchant authentication must not change the public shopping experience.
---

Keep the root storefront public, including for signed-in merchants. Do not apply a
generic post-login redirect from the shop to the merchant editor.

**Why:** Pixel Cloud uses the same app for shopping and catalog management.
Merchants need to review the storefront and their bag while signed in.

**How to apply:** Gate only the merchant editor and merchant APIs. Send explicit
merchant sign-in flows to the editor, not ordinary storefront visits.

Grant merchant privileges explicitly through a trusted administrative action,
never to the first signup and never by inferring the owner's email.

**Why:** Public signups are available for authentication, not authorization.
An automatic first-user grant could let an unrelated visitor control the shop.

**How to apply:** Keep privileged role assignment separate from registration and
resolve accounts in the intended authentication environment.

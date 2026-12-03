# Pixel Cloud merchant catalog

Open `/merchant` (or use **Merchant catalog** in the storefront footer).
The storefront remains public. Signing up does **not** grant catalog access.

## Grant the owner access

1. Create an account through `/sign-up`, then verify its email address.
2. In a trusted shell for the intended environment, run:

   ```sh
   pnpm --filter @workspace/api-server merchant:access grant YOUR_VERIFIED_EMAIL
   ```

3. Reload `/merchant`. To remove access, use `revoke` instead of `grant`.

Only someone with trusted server-shell access can grant the initial merchant role.
The command preserves other metadata and refuses to overwrite an unrelated role.
Development and production authentication accounts are separate. Repeat the grant
in the intended environment; do not copy credentials or assume a development grant
gives production access. No merchant account is automatically selected.

## Editing products

- Create a product, or select an existing one. Product IDs do not change.
- Prices are entered in KWD with up to three decimal places and stored as integer
  fils. For example, `42.900 KWD` is `42900` fils.
- Supply an HTTPS image URL you control, or an existing `/images/…` path. The
  editor does not upload image files. Remote hosts must permit image embedding.
- **Save draft** persists private changes without changing the shop.
- Review the saved values against the currently published product, then explicitly
  publish. A stale revision is rejected instead of overwriting another edit.
- Discarding a draft leaves the published product unchanged.
- Retirement is also a draft change and must be reviewed and published.
- Retired products disappear from the public collection but remain in existing
  bags, marked unavailable and excluded from the subtotal. Customers can remove
  them but cannot increase their quantity. Reactivating requires publishing a
  draft with retirement turned off.

The collection and bags refresh every 30 seconds and on window focus. Publishing
also invalidates the current browser's queries. Payments, live inventory and
delivery promises remain disconnected.

## Database changes

The existing post-merge setup runs the schema push for development. Apply the
schema through the project's normal release process before running the updated
API in another environment. Do not drop catalog or bag records.

## Verification

With the managed API workflow running:

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server test:catalog
pnpm --filter @workspace/scripts test:store
```

The catalog check uses real, disposable development Clerk accounts and a uniquely
named product. It checks permission failures, cross-origin write rejection, input
validation, draft persistence, explicit publication, stale revisions, safe
discard/recreation, retirement, bag preservation, reactivation and revocation. It
removes only the records it creates. Do not point these checks at production.

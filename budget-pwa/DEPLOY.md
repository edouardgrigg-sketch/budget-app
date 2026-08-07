# Wealth Command — install and deployment boundary

## Open and install the PWA

The production address is configured through the connected Vercel project for this repository.

On iPhone:

1. Open the deployed address in Safari.
2. Tap **Share**.
3. Select **Add to Home Screen**.
4. Keep the name **Wealth Command**, then tap **Add**.

The installed PWA caches only its enumerated static app shell for offline loading.

## Current security and data boundary

This is a demo/manual application. It does not connect to a bank or Open Banking provider.

- The build-owned mode in `src/data-boundary.js` defaults to `demo`. Browser storage, URL parameters and imported files cannot select `sandbox` or `live`.
- `sandbox` and `live` deliberately create an empty workspace with a `not-configured` connection state. Enabling either mode requires a reviewed source change.
- Demo balances, institutions, debts and transactions are illustrative and are labelled **Demo data**.
- Locally entered transactions are labelled **Manual**.
- Existing version-4 browser data is treated as untrusted input. A strict migration rebuilds the trusted fixture and selectively restores only validated local edits.
- Invalid or oversized stored data resets to the trusted workspace before rendering.

Browser `localStorage` is unencrypted device-local storage. It is suitable only for this illustrative/manual workspace. Never place provider credentials, access or refresh tokens, consent records, real bank payloads or live account identifiers in it.

## Backup boundary

**More → Export local changes** creates a versioned manual/local-only backup. The allowlist contains only:

- profile name;
- validated manual transactions using local account aliases;
- local goal contributions; and
- IDs of demo transactions the user deleted.

It excludes demo accounts, institution names and suffixes, demo transactions, balances, provider metadata, tokens, consents and raw banking data. Import is limited to 128 KiB and is rejected before file contents are read when the selected file is too large. Parsed backups require exact schemas, safe aliases, bounded records and strings, finite numbers, real calendar dates and allowlisted enums. Runtime transaction IDs are regenerated locally.

## Offline and deployment controls

The service worker precaches only the explicit static shell. It does not runtime-cache arbitrary same-origin responses. API, authentication, OAuth/CDR callback, consent, redirect, provider, webhook, account, transaction, JSON and CSV routes are excluded from sensitive fallback handling. Offline HTML fallback is limited to eligible same-origin document navigation.

Both root and nested Vercel configurations define equivalent security headers. The Content Security Policy disallows inline scripts and `unsafe-eval`. The existing template UI still uses application-authored inline style attributes, so `style-src 'unsafe-inline'` remains temporarily necessary. Move those styles into fixed CSS classes before removing that exception.

Repository contents cannot prove which Vercel project or project root currently serves production. Confirm the selected configuration and response headers on a Vercel preview before treating them as deployed.

## Validate

From the repository root:

```bash
npm run check
npm run build
```

The nested check runs JavaScript syntax checks, dependency-free behavioral security tests and the production build. Both build paths verify that `src/data-boundary.js` and `sw-policy.js` reach the generated output.

## Stage 2 prerequisites

No Basiq or other CDR-provider integration is included in this stage. Before any sandbox or live connection is enabled:

1. Select and contract with a suitable Australian CDR provider and confirm the lawful access model.
2. Add authenticated server-side infrastructure; the static PWA is not a trusted backend.
3. Keep provider credentials and user tokens in protected server-side secret/encrypted storage only.
4. Implement provider-hosted consent initiation, callback-state validation, consent status, expiry, revocation and deletion.
5. Define minimal account/transaction DTOs, retention, audit logging and user-data deletion.
6. Implement verified webhooks, idempotent synchronization, retry limits, monitoring and incident response.
7. Complete provider sandbox validation and an independent security review before enabling live mode.

There are currently no Basiq/provider keys, tokens, consent records or backend secrets in this repository.

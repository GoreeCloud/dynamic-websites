# Server-side Sign In with Identity

| Document control | Value |
| --- | --- |
| Internal document revision | rev.1 |
| External document version | 0.1 (development draft) |
| Last edited | 2026-12-13T14:16:36+00:00 |
| Status | Development candidate; not release-qualified |

The server-only adapter in `server/identity/client.mjs` uses openid-client 6.9.1 (MIT), with exact locked jose 6.3.1 and oauth4webapi 3.8.9 (MIT). The versions match the previously qualified Identity consumer fixture. See [Identity contract and qualification](https://github.com/GoreeCloud/identity/blob/68c21bf3377ef38e525267563b591bafee3f5fdb/docs/SIGN-IN-WITH-IDENTITY.md).

The host application supplies trusted deployment configuration, a registered exact HTTPS callback, a confidential client credential from protected configuration, and a transaction store bound to an opaque server-generated browser session identifier. Never derive these values from untrusted HTTP input. The store must atomically replace pending transactions and atomically consume matching, unexpired state once, isolate sessions, protect verifiers, bound capacity and expire records. No production store is provided or qualified here.

The adapter discovers only the configured Keycloak realm, denies redirects and unexpected endpoint destinations, uses standard S256 PKCE, nonce, state, confidential client authentication and explicit library signature verification. It checks subject-bound minimal UserInfo, requires authentication time and returns only issuer, subject and authentication time. Fresh authentication uses prompt=login/max_age=0 and library auth_time checks. Errors are generic; no provider error, token or client secret is returned. The caller must implement same-origin CSRF-protected initiation, canonical callback request validation, session rotation, secure cookie handling, authorization, expiry/revocation, request limits and safe failure recovery. A verified principal is not a grant of application permissions.

Local tests exercise the actual library with mocked HTTPS discovery/token/JWKS/UserInfo responses and ephemeral RSA signatures: successful exchange, wrong browser binding, callback mismatch, replay, expired auth_time, wrong issuer/audience/nonce, expired ID token, missing auth_time, invalid signature, mismatched UserInfo, insecure configuration and off-origin endpoint denial. This is not actual provider/network or website runtime qualification. The public in-process dispatcher remains unchanged and private routes remain denied. No listener, issuer registration, frontend login button, production sessions or account changes are implemented by this candidate.

Run from the repository root:

```sh
cd server/identity
npm ci --ignore-scripts --no-audit --no-fund
npm audit --omit=dev --audit-level=high
node --test client.test.mjs
```

The exact dependency lock and audit gate are separate from the existing frontend. All six MIPS remain operationally unqualified. Roll back via a reviewed revert of this isolated development candidate. No deployment, release or Anchor designation.

# Dynamic Websites architecture — development proposal

The independent ownership boundary is shared web runtime/policy and composition conventions, not product-specific APIs or business records. Keep the static homepage under static-websites. The development preview uses React 19.3.1 with TypeScript 5.9.3, consuming released GC UI 1.0.0 stylesheet assets. Browser and production qualification remain pending. Node 24 built-ins provide an isolated, dependency-free reference core; the core is not a browser frontend.

## Phase 1

`src/core.mjs` models a transport-neutral, immutable, deny-by-default request contract. Only GET/HEAD health and capabilities are modeled. The response is synthetic, not live service health or a public endpoint. No listener, credentials, storage, account lookup, network, environment inspection or proxy trust. `src/cli.mjs` is a first-party local read-only status/capability interface. Tests run without opening sockets or installing packages.

## Future architecture

React presentation and SSR composition -> website adapter -> request policy -> explicit authorized product interfaces. Public and private routes must be independently classified. Identity must establish the verified principal before private data access; Mesh supplies scoped service contracts. Open Sync owns account/application-state sync, not general product data. Wardveil and GoreeShield retain their distinct authorities. Browser UI, host validation, HTTP parsing, request-size limits, TLS, rate limits, trusted proxy handling, CSRF, session revocation, recovery and deploy gates are separate required work. No simulated authentication.

## Acceptance milestones

1. Pure request-policy tests and exact-source CI.
2. SSR preview and GC UI asset consumption implemented in development; browser, accessibility, interactive runtime and production qualification pending.
3. Real per-platform integrations, contract and negative testing; optional analytics opt-in, never tracking.
4. Isolated self-host deployment with approved hostname, private ingress, least privilege, health and rollback.
5. Independent security, privacy, recovery and release review. No release designation from this roadmap.

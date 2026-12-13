# GoreeCloud Dynamic Websites

| Document control | Value |
| --- | --- |
| Internal document revision | rev.1 |
| External document version | 0.1 (development draft) |
| Last edited | 2026-12-13T14:16:36+00:00 |
| Status | Development candidate; not release-qualified |

**Status:** Development foundation — in-process request policy, inspection CLI and offline-rendered React preview; no listener, release or deployment.

## Purpose
Provide a privacy-first, self-hosted foundation for developing and maintaining GoreeCloud websites that require server-side rendering, authenticated interactions, live content, APIs or persistent application data.

## Operational role
Own shared dynamic website architecture, reusable website-specific runtime components, routing and rendering conventions, integration contracts, deployment templates and website-specific security, accessibility, recovery and testing guidance. Where a dedicated product repository already owns an application or API, consume its supported interfaces rather than duplicating its source, data or responsibilities.

The [static-websites](https://github.com/GoreeCloud/static-websites) repository retains ownership of the public static homepage and static publishing assets. No migration or production change is implied.

## Mandatory integrations
All six Mandatory Integrated Platform Systems must be assessed and integrated where applicable:
- GoreeCloud UI — accessible, consistent web design and interaction.
- GoreeCloud Mesh — scoped service interoperability and orchestration.
- GoreeCloud Identity — authentication, authorization and account boundaries.
- Open Sync — applicable account/application-state continuity, synchronization and recovery.
- Wardveil — cybersecurity, threat prevention, monitoring and defense.
- GoreeShield — privacy, consent, data minimization and governance.

Document integration contracts and test evidence before claiming adoption. Do not implement competing identity, synchronization or security authorities.

## Planned scope
- Server-rendered and interactive websites, shared templates, APIs and content adapters.
- Public/private access separation, safe sessions, input validation, secure headers and dependency review.
- Self-hosted deployment on approved infrastructure, isolated previews, health checks, backups, tested recovery and rollback.
- Responsive accessible interfaces and official website, GitHub profile, approved social links and repository link in applicable settings.

No production listener, DNS change, data migration, telemetry or credential storage is authorized by this development foundation. Public disclosure, technology selection and deployment are separate decisions. Keep secrets, family data and private operational records outside Git.

## Documentation authority
OpenCloud retains canonical governance and operational records; this repository owns its source and source-facing documentation. The original repository documentation is licensed under [Apache-2.0](LICENSE), copyright (c) 2026 GoreeCloud. Trademark rights are separate. No third-party source or assets have been imported. Future code and dependencies require provenance, compatibility and attribution review before adoption or distribution.

## Identity integration

See [server-side Sign In with Identity](docs/IDENTITY.md) for the reviewed development adapter and required host session/authorization boundaries. No listener or production authentication is enabled.

## Development checks

Node.js 24, React/React DOM 19.3.1, TypeScript 5.9.3, and GoreeCloud UI Stable 1.0.0. Review the exact lockfile and use `npm ci --ignore-scripts --no-audit --no-fund`, then `npm run typecheck`, `npm test`, and `npm run preview`. The last command creates a new private temporary directory and prints the path to its locally viewable index.html; it does not open a listener. `node src/cli.mjs capabilities` inspects the independent, dependency-free policy. No live service or release eligibility is claimed. See [frontend qualification](docs/FRONTEND.md), [architecture](docs/ARCHITECTURE.md), [integrations](docs/INTEGRATIONS.md) and [security](docs/SECURITY.md).

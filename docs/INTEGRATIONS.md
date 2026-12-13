# Integration inventory — unqualified development scope

| Document control | Value |
| --- | --- |
| Internal document revision | rev.1 |
| External document version | 0.1 (development draft) |
| Last edited | 2026-12-13T14:16:36+00:00 |
| Status | Development candidate; not release-qualified |

| Authority | Planned contract | Current status |
| --- | --- | --- |
| GoreeCloud UI | Stable web tokens, components and accessible React composition | Applicable; preview uses pinned Stable CSS, full integration and accessibility qualification pending |
| GoreeCloud Mesh | Versioned scoped API/MCP/webhook adapters | Applicable to future cross-service access; pending |
| GoreeCloud Identity | Authoritative identity/session and authorization, deny on outage | Server-only OIDC adapter with local signed synthetic response tests; actual private route/session/Identity runtime integration pending, no live credentials |
| Open Sync | Consent-scoped application state, conflicts and recovery | Applicable when cloud application-state sync is introduced; pending, no state |
| Wardveil | Security event and incident controls | Applicable; local policy tests only, integration pending |
| GoreeShield | Consent, data minimization and privacy controls | Applicable; no collection in core, integration pending |

Each actual website must independently reassess all six and verify its contracts before Anchor eligibility. No integration is marked PASS. The core only exports fixed metadata, not live platform availability. API model is in-process only. MCP, SSH management and webhooks require qualified scoped Mesh/host interfaces; none are exposed. First-party CLI currently supports only local inspection. AI and Notify: assess per website use case before adding; no inference or notifications in this core. Optional application analytics must be off by default and consent-scoped when implemented. Official site, GitHub profile, verified social links and owning repository link are required in applicable settings; no settings UI exists yet. Do not invent social links or send data to another service.

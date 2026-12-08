# Security and privacy boundaries

Development only. The policy accepts only canonical exact route strings and GET/HEAD; rejects noncanonical paths, unknown paths, body-capable methods and private routes without reading an identity or trusting caller-supplied headers. It never reflects request input. Uniform JSON headers disallow caching and browser embedding. HEAD returns no body. Error responses are generic. No listener, network, environment reads, cookies, telemetry or secrets. The CLI rejects unexpected arguments without echoing them.

The pure core is not a substitute for an HTTP parser, gateway, authentication, authorization, production CSP review, transport security or deployment hardening. A future adapter must reject malformed/ambiguous request targets before decoding or normalization, bound input, validate trusted host/proxy, prevent request smuggling, enforce TLS and timeouts, enforce sessions and CSRF on private routes, and obtain actual authorization from Identity. Do not use the core as a public standalone server. No automatic external calls, no data persistence. Use only synthetic inputs until the relevant controls and recovery are qualified.

Roll back development by reverting the candidate commit after review; no runtime or data migration to reverse. Report security issues privately to the repository owner; never include secrets in issues or logs.

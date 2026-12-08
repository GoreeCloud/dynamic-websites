# React preview — development only

React and React DOM 19.3.1, TypeScript 5.9.3, Node 24, and GoreeCloud UI Stable 1.0.0. The lockfile pins all eight packages by source and SHA-512. The first-party UI release is a GitHub asset, not an npm registry release; independently reviewed SHA-256: `6b13562f5c6d96da838b0dbf39ff13615935266b991474c213cc7d93243c8df1`. React, React DOM, scheduler, csstype, the type packages and GC UI use MIT; TypeScript uses Apache-2.0. Retain upstream license notices and distribution terms; no third-party source is relicensed. The preview copies the released CSS and both applicable license texts. Public package advisories must be checked at each dependency update. Do not run lifecycle scripts or automatic dependency upgrades.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm test
npm run preview
```

Open the printed index.html path locally. Each invocation produces a separate private temporary directory, no overwrite, no HTTP listener or deployment. Remove the generated directory when finished. The preview uses semantic HTML, keyboard skip link, responsive layout and released GC UI tokens; these are source properties, not verified browser or assistive technology acceptance. Only official user-initiated navigation links leave the page; no external resource requests or browser scripts are generated. All six MIPS are explicitly unqualified. No fake account flow or platform status. Social links and settings, theme preference, real interactive website, HTTP adapter, authorization, telemetry consent, and full MIPS verification remain pending. Do not expose this preview as production.

Development provenance: npm public version metadata matched independently retrieved archives, archive members and license files reviewed, scripts disabled, exact lock installation performed offline, and local type check and render tests run with a read-only project and network-disabled namespace. Seven public npm package versions returned no results in the public bulk advisory query at qualification time; this is a limited check, not proof of vulnerability absence. No hosted frontend CI result or browser validation is asserted in this document.

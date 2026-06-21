# ADR-0012: Automated test strategy

- Status: Accepted
- Date: 2026-06-15

## Context

The app is React, TypeScript, and MapLibre GL. Its code splits cleanly by how it
is best verified: pure logic (URL state, search resolution, coverage
derivation), presentational components that render and handle interaction in the
DOM, and components wired to MapLibre's WebGL canvas.

Automated testing already exists but only as scattered, implicit choices, with
no record of why. Logic has unit tests (Vitest). Component-level tests do not
exist and there is no harness for them. There are no end-to-end tests and no
coverage gate. A common assumption is that the assembled UI cannot be
unit-tested, which holds only for the WebGL surface, not for plain
presentational components, which jsdom renders faithfully.

Two failure modes threaten a project this size. Leaning on end-to-end tests for
everything yields a slow, brittle suite that is painful to run and skipped under
pressure (the "ice-cream cone"). Forcing DOM- or map-dependent behaviour into
jsdom yields hollow tests that assert nothing real. The decision needed is a
single strategy: what layers exist, what each is responsible for, and where the
boundaries sit, so that tests are designed in as a first-class concern rather
than retrofitted as an afterthought.

## Decision

Testing is organised as three layers, each owning one responsibility, and tests
are written alongside the feature rather than deferred to a trailing pass.

1. **Logic (Vitest).** Pure functions: URL state, search resolution, coverage
   derivation. No DOM.
2. **Component (React Testing Library in jsdom).** A component's rendered
   output, its interaction, and the accessible contract it exposes, rendered
   without a real map.
3. **End-to-end (Playwright).** The assembled application in a real browser,
   including the MapLibre WebGL surface and complete user flows.

The boundary between the component and end-to-end layers is a single rule: if a
component renders meaningfully in jsdom without a real map, it belongs in the
component layer; if it needs the map canvas or the whole assembled application,
it is tested end-to-end.

A component that owns a MapLibre instance is excluded from the component layer.
Any real logic inside it is extracted to the logic base or to a thin
presentational child that can be tested there, and the map wiring is verified
end-to-end. "Untestable in jsdom" is a signal to extract, not grounds for a
hollow test.

Code coverage is enforced only at the logic base (the `services` and `domain`
source). Coverage there is honest, because executing a pure branch in a test
almost always means asserting its behaviour. The component and end-to-end layers
may have coverage reported, but it is never gated: a threshold on view code
rewards shallow render-only tests that execute lines without asserting anything,
which conflicts with the rule against tautological tests.

Tooling: the component layer uses React Testing Library with jest-dom matchers
and user-event, running inside the existing Vitest and jsdom setup, so no new
runner is introduced. The end-to-end layer uses Playwright, which drives
Chromium, Firefox, and WebKit, handles the WebGL context headlessly, grants
clipboard permissions cleanly for the share-URL flow, and starts the built
preview server through its webServer configuration.

## Alternatives considered

- **End-to-end tests only, with no component layer.** Verifying every UI
  behaviour through a real browser is the "ice-cream cone": the suite grows slow
  and brittle, runs get skipped under time pressure, and a small presentational
  regression costs a full browser launch to catch. Rejected; the component layer
  gives fast, isolated feedback for everything that does not need a real map.
- **Everything in jsdom, with no end-to-end layer.** Tempting because one runner
  would cover all tests, but jsdom cannot render the MapLibre WebGL canvas, so
  the assembled map, marker placement, and pan and zoom behaviour could only be
  faked. Those fakes assert nothing real. Rejected; the map surface and full
  user flows need a real browser.
- **Cypress for end-to-end instead of Playwright.** Cypress has strong
  ergonomics, but it cannot drive the WebKit engine (Safari coverage matters for
  a share-by-URL web app), its clipboard handling is awkward (the copy-URL flow
  is a core smoke test), and its in-browser execution model fits the WebGL and
  multi-context cases here poorly. Rejected in favour of Playwright.
- **Enforcing coverage on all layers.** A threshold on component and end-to-end
  code looks stricter but rewards shallow render-only tests that execute lines
  without asserting behaviour, which conflicts with the rule against
  tautological tests. Coverage is honest only at the pure-logic base. Rejected;
  the gate applies to the logic layer alone, and the higher layers are reported
  but not enforced.

## Consequences

Easier:

- Presentational components get fast, isolated tests in jsdom, so most UI
  behaviour is verified in milliseconds without launching a browser.
- Every test has an obvious home: the boundary rule ("renders without a real
  map" versus "needs the map canvas or the whole app") tells a contributor which
  layer a new test belongs in.
- The coverage number stays trustworthy, because it measures only the pure-logic
  base, and CI fails fast when a logic branch loses its test.
- The end-to-end suite stays small and focused on what genuinely needs a
  browser, which keeps it fast enough to actually run and trust.

Harder, or newly required:

- Three test setups now exist: Vitest with jsdom (logic and component) and
  Playwright (end-to-end). New dev dependencies follow: React Testing Library,
  jest-dom, and user-event for the component layer, plus Playwright and a
  browser binary in CI for end-to-end.
- CI does more work: an end-to-end job that installs a browser and runs flows in
  it, on top of the existing Vitest run.
- A component that owns a MapLibre instance can no longer hold untested logic.
  Its logic must be extracted to the base or to a thin presentational child,
  with the map wiring left to end-to-end. "Untestable in jsdom" becomes a signal
  to refactor, not grounds for a hollow test.

Commitments:

- Tests are written alongside the feature, not deferred to a trailing pass.
- The coverage gate includes only the logic globs (services and domain).
  Component and end-to-end coverage may be reported, but are never enforced.
- The three layers and the boundary rule are the standing contract for where
  test code lives; later work is written against this ADR.

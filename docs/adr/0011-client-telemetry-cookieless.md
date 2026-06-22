# ADR-0011: Client telemetry (cookieless, consent-banner-free)

- Status: Accepted
- Date: 2026-06-14

## Context

Once V1 is public (ADR-0010), the project is run solo with no team to notice
failures and no insight into use. Two needs arise: **error visibility** (knowing
when the app breaks in a real user's browser: device/WebGL quirks that tests and
the e2e suite cannot anticipate) and **basic usage metrics** (is anyone using
it, where visitors come from, which features get touched). Host-level request
analytics (Cloudflare Pages) already answers coarse traffic at the host layer
with no code; this decision concerns the **in-app client telemetry** layer on
top.

The dominant constraint is consent. Under GDPR/ePrivacy, the trigger for a
consent banner is essentially storing identifiers on the device or otherwise
tracking identifiable individuals. A consent banner is friction that, for an
account-free map, buys nothing the product needs. The question is therefore
whether to adopt telemetry that avoids the banner entirely by design.

What is actually wanted is aggregate signal (counts, sources, geography, and a
few chosen in-app events such as "place added" or "share clicked") and "what
broke and where". What is explicitly **not** wanted (for now) is identifying or
following individuals across visits.

## Decision

Adopt **cookieless, consent-banner-free client telemetry by design.** No
persistent device identifier is stored and no individual is tracked across
visits, which removes the GDPR/ePrivacy basis for a consent banner, so none is
shown.

Use **two specialised privacy-first tools**, not one combined tool:

- **Product analytics:** a cookieless, privacy-first analytics tool (Plausible /
  Umami class): aggregate visitors, pageviews (so shared `?places=…` URLs
  surface as traffic), referrers, country-level geography, device/browser, plus
  a small set of explicit **custom events** chosen by us (e.g. place added,
  share/copy clicked, clear all).
- **Error tracking:** a Sentry-class tool (hosted Sentry or self-hostable
  GlitchTip), configured **without PII or cookies**: capturing exception, stack
  trace, and browser/OS/device only.

**Explicitly out of scope** (deferrable, not needed now): cross-visit identity
and returning-visitor precision, per-user journeys, session replay, and
performance monitoring.

## Alternatives considered

- **Consent banner + standard tooling.** Allows persistent identifiers,
  returning-visitor counts, and per-user journeys. Rejected: it adds a banner
  (friction the product does not need), enables tracking we explicitly do not
  want now, and the identity features it unlocks are precisely the ones declared
  out of scope.
- **One combined analytics+errors tool.** Fewer integrations. Rejected: error
  tracking and analytics are different jobs (stack traces vs. event counts), and
  the best-in-class privacy-first options are separate products with their own
  free tiers; a combined tool would compromise one side. Two specialised tools
  each do their job well.
- **Host analytics only (no in-app layer).** Cloudflare's request analytics is
  free and already enabled. Rejected as insufficient alone: it gives traffic but
  neither in-app behaviour (custom events) nor error/stack-trace visibility. It
  remains the coarse baseline beneath this layer, not a replacement.
- **No telemetry at all.** Rejected: flying a public, solo-run app blind to
  failures is the thing this avoids; cookieless telemetry gets the signal
  without the consent cost, so there is no reason to forgo it.

## Consequences

- **No consent banner**, justified by design (no persistent identifier / no
  individual tracking), not merely by preference; this is the legal basis and
  should remain true of any tool chosen.
- Telemetry is **aggregate**: "100 people added a place", not "user X did A then
  B". Returning-visitor figures are approximate at best. Accepted; individual
  identity is explicitly out of scope for now.
- Any tool's domain(s) must be admitted in the deploy **CSP** (ADR-0009 / the
  deploy-time headers configuration); adding telemetry means updating the CSP,
  not just app code.
- Both tools only emit once **real users exist**, so this work is
  **post-launch**: it sequences after the public deploy, not before it. Host
  analytics covers the launch-day traffic question in the meantime.
- The specific products (Plausible vs. Umami; Sentry vs. GlitchTip) are
  implementation choices within the posture and may be finalised at build time;
  the cookieless/consent-free posture and the two-tool split are the binding
  decisions here.
- The out-of-scope items (identity, journeys, replay, perf) remain available as
  a future, deliberate addition if a real need appears; adopting them would
  reopen the consent question, by design.

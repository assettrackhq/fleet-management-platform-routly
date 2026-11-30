# Routly Commercial License

Routly is **dual-licensed**. You may use it under either:

1. the **GNU Affero General Public License v3.0** (see [`LICENSE`](./LICENSE)) — free of charge, or
2. a **Routly Commercial License** — a paid agreement that removes the AGPL's
   source-disclosure obligations.

You choose. Both cover the same code.

---

## What the AGPL requires of you

The AGPL is a strong copyleft licence. Two obligations matter in practice:

- **Distribution (§5).** If you give Routly to someone else — modified or not — you must
  give them the complete corresponding source under the AGPL.
- **Network use (§13).** If you run a **modified** Routly and let anyone interact with it
  **over a network**, you must offer those users the complete corresponding source of your
  modified version, under the AGPL. Running it privately, unmodified, triggers nothing.

"Corresponding source" includes your changes: custom reports, integrations, branding work,
extra modules compiled into the same program.

The AGPL is a fine fit if you self-host Routly for your own fleet, or if you are happy to
publish your changes. It is usually **not** a fit if you resell access to it.

---

## When you need a commercial licence

You need one if any of the following is true:

| Situation | Why |
|---|---|
| You offer Routly (or a derivative) to customers as a hosted or white-label service | §13 would force you to publish your modifications to every user |
| You resell Routly under your own brand as a telematics service provider | Same, plus your branding and integrations are part of the corresponding source |
| You embed Routly in a closed-source product | §5 would force you to release that product's source |
| Your legal, procurement, or security policy prohibits AGPL code | Common in enterprise and public-sector procurement |
| You need a warranty, indemnity, or liability cap | The AGPL disclaims all of them |

If you simply run Routly on your own infrastructure for your own vehicles and do not
distribute it, **the AGPL is enough and you owe nothing.**

---

## What the commercial licence adds

- A non-exclusive, perpetual-for-the-term right to use, modify, and distribute Routly
  **without** the AGPL's source-disclosure obligations.
- The right to white-label and sublicense to your own customers.
- Warranty, indemnification, and a liability cap.
- Priority support with a contractual SLA, and a defined security-patch window.
- Named technical contact and input into the roadmap.

Commercial licences are sold per deployment, tiered by the number of tracked units.
Pricing and terms: **sales@routly.app**.

---

## Third-party components

Routly depends on third-party open-source packages, each under its own licence (MIT,
Apache-2.0, BSD, and others). Those licences are unchanged by this document and continue to
govern those components. A commercial Routly licence covers Routly's own source code only.

Optional companion services you may deploy alongside Routly — for example Traccar, used as a
protocol gateway — are separate programs under their own licences and are not covered here.

---

## Contributions

Routly can only be offered under a commercial licence if the project holds the necessary
rights to every line of it. Contributors therefore sign off their commits under the
Developer Certificate of Origin and grant the project the right to relicense their
contribution commercially — see [`CONTRIBUTING.md`](./.github/CONTRIBUTING.md). Contributions keep
their AGPL availability to everyone; the grant only lets the project *also* sell them.

---

## Licensor

Routly is developed and licensed by **Asset Track** (`<LEGAL ENTITY NAME, REGISTRATION No.,
REGISTERED ADDRESS>`).

- Licensing and sales: sales@routly.app
- Security: see [`SECURITY.md`](./.github/SECURITY.md)

This document summarises the licensing model. It is not itself the commercial agreement;
the signed agreement governs.

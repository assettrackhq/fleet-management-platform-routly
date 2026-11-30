# Contributing to Routly

Thank you for contributing. The full guide — setup, how a change is made, the
coding rules, testing, dependencies and releasing — lives in one place:
[`apps/docs/docs/development/contributing.md`](../apps/docs/docs/development/contributing.md),
published at <https://docs.routly.app/development/contributing>.

In short: open an issue first, keep a pull request to one issue (`Closes #123`),
use [Conventional Commits](https://www.conventionalcommits.org/), and run
`pnpm type-check`, `pnpm lint` and `pnpm test` before you push. Taking part means
keeping to the [Code of Conduct](CODE_OF_CONDUCT.md); security vulnerabilities go
to [SECURITY.md](SECURITY.md), not the issue tracker.

## Legal

Routly is [dual-licensed](../LICENSE-COMMERCIAL.md): AGPL-3.0 for everyone, plus a paid
commercial licence for companies that cannot accept the AGPL's source-disclosure terms.
That model only works if the project holds the rights to relicense every contribution, so we
ask two things of you.

### 1. Sign off your commits (DCO)

Add a `Signed-off-by` line to each commit — `git commit -s` does it for you:

```
Signed-off-by: Your Name <your.email@example.com>
```

By signing off you certify the [Developer Certificate of Origin 1.1](https://developercertificate.org/):
that you wrote the contribution, or have the right to submit it under the project's licence.
Use your real name and a real email address. The DCO check runs on every pull request,
maintainers' included; only bot accounts are exempt.

The DCO workflow checks every commit in a pull request and fails on one without the line,
or with a line naming somebody other than the author. If you have already pushed:
`git rebase --signoff <base>..HEAD && git push --force-with-lease`.

### 2. Relicensing grant

By submitting a pull request you grant Asset Track a perpetual, worldwide, non-exclusive,
royalty-free, irrevocable right to use, reproduce, modify, and distribute your contribution
**under the AGPL-3.0 and under Routly's commercial licence terms**, including the right to
sublicense.

You keep the copyright to your work. Your contribution stays available to everyone under the
AGPL — the grant only lets the project *also* offer it commercially, which is what funds
maintenance.

If you cannot make this grant (for example, your employer owns the code and has not
authorised it), say so in the pull request before we review it.

Contributions that bundle third-party code must state its origin and licence. We cannot
accept code under GPL-incompatible or source-available licences.

## Questions?

- Open an [issue](https://github.com/assettrackhq/fleet-management-platform-routly/issues) for bugs or feature requests
- Ask in [Discussions](https://github.com/assettrackhq/fleet-management-platform-routly/discussions) — questions, ideas, help
- Email: support@routly.app (licensing: sales@routly.app)

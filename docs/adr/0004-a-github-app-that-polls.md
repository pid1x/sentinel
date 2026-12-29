# A GitHub App that polls

Sentinel reaches GitHub as a GitHub App. It asks for open pull requests at a
regular interval and receives no webhooks. GitHub advises webhooks over polling.
Sentinel polls because it then needs only outbound connections: no public
address, no tunnel and no webhook secret. After an outage the next poll sees
every open pull request, while GitHub does not retry a failed webhook delivery.

A private app can only be installed on the account that owns it, so an app that
serves several accounts has to be public, and anyone can install it. Each
deployment therefore lists the accounts it serves. An installation on any other
account is ignored, and an empty list means nothing is reviewed.

Whoever runs a copy of Sentinel registers their own app.

## Considered Options

- **Webhooks.** Dropped because the machine would need a public endpoint, and a
  catch-up poll as well to find missed deliveries.
- **A GitHub Action.** Dropped because every reviewed repository would need a
  workflow file and a secret.
- **One private app per account.** Dropped because one deployment would have to
  manage several apps and private keys.

## Consequences

- A review starts up to one interval after the pull request is opened.
- One private key covers every installation, so a leaked key affects all of them.

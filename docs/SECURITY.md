# Security and demo boundaries

QRPay shares three seeded accounts between local visitors. Spring Boot checks the selected payer against the request but does not authenticate the demo account selection. The individual and merchant screens are views into the same demo. The original Spring routes remain available to callers that can directly reach the backend. Spring binds to loopback by default. Compose allows Spring to bind within its private network and publishes only the frontend on loopback. The H2 console is disabled.

The Next.js integration restricts upstream hosts and routes, rejects redirects, limits JSON request bodies, checks write origins, validates responses, and sets no-store on API responses. A nonce-based CSP restricts scripts. Style attributes remain enabled for chart positioning and component styling. Permissions Policy restricts camera use to the same origin. Frame embedding is blocked and referrers are omitted. HSTS is enabled when the configured origin uses HTTPS.

A scan opens a review screen only. Images are decoded locally with input size and type checks. Exported CSV fields are quoted and formula prefixes are escaped. Payment submission requires explicit confirmation, uses no automatic mutation retries, and checks authoritative status after an ambiguous result. Balances are never incremented optimistically. The transaction UUID is a demo reference and confers no authorization.

Before integrating real funds, add authenticated accounts and server-side authorization, CSRF protection for any cookie sessions, a durable currency-aware ledger, provider settlement and reconciliation, audit logging, rate limiting, and production dependency maintenance. Review authorization, transaction isolation and operational controls under the target infrastructure. The H2 demo resets on reboot and has no provider integration.

## Dependency audit

The frontend npm audit reported zero advisories for the installed lockfile. An OSV scan of 63 resolved Maven dependencies listed 116 distinct advisories with the original Spring Boot 2.7.0 parent and 106 with 2.7.18. Sixteen dependencies still matched advisories after the patch, including Spring Framework, Tomcat, Jackson, Logback, SnakeYAML and H2. Spring Boot 2.7.18 is the final open-source 2.x release. Keep this demo local and migrate to a supported Java and Spring Boot baseline before public or real-money deployment. [Spring Boot 2.7.18 release notes](https://spring.io/blog/2023/11/23/spring-boot-2-7-18-available-now/)

Request creation keys are random UUIDs. The creator tab keeps its recent key and per-request keys in session storage to recover and cancel requests during that tab session. Shared links contain the transaction reference alone. The cancellation endpoint requires the creation key and rejects a viewer with a different key. The payment service still uses shared seeded accounts, and deployment beyond a private demo requires authenticated ownership and a durable payment ledger.

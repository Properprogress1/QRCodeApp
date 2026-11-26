# Testing

From `frontend` run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm audit --audit-level=high`.

From `qrcode-payment-generator`, run `./mvnw -B test` with Java 11. The concurrency test uses a separate in-memory database and verifies that simultaneous attempts to process one reference debit and credit only once.

For browser tests, run `npx playwright install chromium` and `npm run test:e2e` from `frontend` after building. Playwright starts the frontend on 3100 and the backend on 8181 with a dedicated in-memory database. A local Chrome installation can be selected with `PLAYWRIGHT_CHANNEL=chrome`.

The browser suite tests real QR image upload and decoding, manual entry, confirmation, refreshed balances and history, duplicate prevention, insufficient balance, lost responses, backend availability, security headers, and mobile keyboard navigation. To check physical camera behavior, visit the scan screen on localhost or HTTPS and try allowing and denying permission.

## Verification on this checkout

The Java 11 Maven package command passed all three backend tests. The standalone Next.js build, ESLint, strict TypeScript, Prettier, and 11 Vitest tests passed on Node.js 24. All seven Playwright scenarios passed on Chrome against the isolated H2 backend. They verify image decoding, camera permission handling, reconciliation when polling confirms a previously unknown payment outcome, and QR recovery, sharing and cancellation after a lost creation response. Physical camera capture requires a device check.

The Compose CLI validated the configuration, and all base image manifests resolved. Container startup requires Docker Engine and is covered by the Compose smoke job in the workflow.

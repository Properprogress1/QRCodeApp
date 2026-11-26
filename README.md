# QRCodeApp / QRPay

QRPay is a local workspace for simulated QR-code payments. Use **Request money** to create a fixed-amount QR or payment link for the demo merchant or an individual. Pick the individual expected to pay. On the review screen, select that individual under **Paying as** and confirm. The merchant and individual dashboards show their balances and activity. The demo account selectors simulate identity for local testing.

- `frontend/` contains the Next.js App Router application.
- `qrcode-payment-generator/` contains the Spring Boot REST API and in-memory H2 database.
- `docs/` contains the integration contract, architecture, testing and deployment guidance.

With Java 11 and Node.js 24, run `./qrpay` from this directory to build and start both services. Open http://localhost:3000 once the launcher reports that QRPay is ready. Press Ctrl+C to stop both services. Use `./qrpay build` to build only or `./qrpay start` to reuse both build outputs. Docker users can also run `docker compose up --build`. Individuals #1 and #2 and merchant #12345 each start at $1,000.00. The demo database resets when the backend restarts.

See [local deployment](docs/DEPLOYMENT.md), [API integration](docs/API_INTEGRATION.md), [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md) and [testing](docs/TESTING.md).

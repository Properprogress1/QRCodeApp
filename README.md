# QRCodeApp / QRPay

QRPay is a local workspace for simulated QR-code payments. Generate a payment request for the demo merchant, scan it or enter its reference, review and confirm the transaction, then view the updated balances and demo receipt.

- `frontend/` contains the Next.js App Router application.
- `qrcode-payment-generator/` contains the Spring Boot REST API and in-memory H2 database.
- `docs/` contains the integration contract, architecture, testing and deployment guidance.

Start Spring Boot with Java 11 and run the frontend with Node.js 24, or run `docker compose up --build`. Open http://localhost:3000. Customer #1 and merchant #12345 each start at $1,000.00. The demo database resets when the backend restarts.

See [local deployment](docs/DEPLOYMENT.md), [API integration](docs/API_INTEGRATION.md), [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md) and [testing](docs/TESTING.md).

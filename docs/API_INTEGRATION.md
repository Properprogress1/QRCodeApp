# QRPay API integration

The original Maven module targets Java 11 and Spring Boot 2.7.0, with Spring Data JPA, Hibernate UUID generation, ZXing 3.5.1 and an in-memory H2 database. The implementation updates the Spring Boot parent to 2.7.18 to pick up the final open-source patch release while retaining Java 11. The default HTTP port is 8080. Spring binds to loopback unless SERVER_ADDRESS overrides it. SQL initialization resets data on restart. Individuals 1 and 2 and merchant 12345 each start at 1000.00. The transaction stores scalar account identifiers and a local creation timestamp. Amounts use Java BigDecimal and DECIMAL(19,2). The original test suite is a Spring context smoke test. There is no configured authentication, CORS, OpenAPI or custom exception handler in the original module.

All original successful responses are JSON with HTTP 200. POST bodies use application/json where applicable.

| Method and path | Request | Response |
| --- | --- | --- |
| POST /api/payments/generate-qr | userId, merchantId, positive amount, currency, optional description | transactionId, paymentDetails, qrCodeBase64 |
| POST /api/payments/process/{transactionId} | UUID path parameter, empty body | transactionId, status SUCCESS, userBalance, merchantBalance, paymentDetails |
| GET /api/test/status | None | status, users, merchants, userCount, merchantCount |
| GET /api/test/init-data | None | userCreated, merchantCreated |

The QR is a Base64 PNG encoding a JSON string containing the UUID. Original field validation returns 400. Original unhandled application exceptions returned 500. Transaction records use PENDING and COMPLETED, with no persisted FAILED state.

## Demo integration

| Browser route | Spring Boot route | Success response |
| --- | --- | --- |
| GET /api/demo/overview | GET /api/demo/overview | customerBalance, individualBalance (individual 2), merchantBalance, transactions |
| GET /api/demo/transaction/{uuid} | GET /api/demo/transactions/{uuid} | Transaction snapshot |
| POST /api/demo/generate | POST /api/payments/generate-qr | transactionId, qrCodeBase64 |
| POST /api/demo/process/{uuid} | POST /api/payments/process/{uuid} | transactionId, status SUCCESS |

The read routes restrict records to the three demo accounts. The overview limits records to the most recent 500 and accepts an optional `account` query parameter to return activity involving that account. Snapshots include the payer in `userId`, either `merchantId` or `recipientUserId`, and an optional `description` that appears on the shared review page. Snapshot amounts and balances are decimal strings. The legacy mutation responses retain their original JSON field types. The frontend does not calculate balances from those responses.

The browser routes require a matching Origin header on writes. Generation accepts a positive decimal string with up to 17 whole digits and two fractional digits, a demo payer, exactly one recipient (merchant or individual), and USD. Self-payments are rejected. Processing uses the `X-Demo-Payer` header (default 1) and rejects a payer that does not match the request. Spring updates the payer and recipient balances atomically. The Spring DTO additionally validates database precision and text lengths. The original endpoint still accepts numeric JSON amounts. Spring errors now include 404 for a missing transaction or account, 409 for an already processed transaction and 422 for insufficient balance. Insufficient balance leaves the request pending. The browser API normalizes errors to a JSON object with a code and returns 502 for unexpected responses, 503 for unavailable services and 504 for upstream timeouts. The payer header selects a seeded demo account. No session or authentication headers are forwarded. Responses from the browser API use Cache-Control: no-store.

## Request recovery, sharing and cancellation

| Browser route | Spring Boot route | Request and response |
| --- | --- | --- |
| POST /api/demo/generate | POST /api/payments/generate-qr | Accepts an optional UUID `Idempotency-Key` header. Returns the existing reference, QR image and payment path when the same customer retries the same details. Reusing a key with different details returns 409. |
| GET /api/demo/recover | GET /api/demo/requests/current | Requires the creation key in `Idempotency-Key`. Returns the original reference, QR image and payment path. |
| GET /api/demo/qr/{id} | GET /api/demo/transactions/{id}/qr | Recreates the original QR image from its reference. |
| POST /api/demo/cancel/{id} | POST /api/demo/transactions/{id}/cancel | Requires the original creation key. Returns the transaction snapshot with status CANCELLED. A matching repeat returns the same snapshot. |

Transaction snapshots and QR responses include a relative `paymentPath` such as `/payment/{uuid}`. The frontend combines it with its own origin to share a link. Existing QR payloads continue to encode the transaction UUID. Normal payment processing requires explicit confirmation and returns 409 with `PAYMENT_CANCELLED` for a cancelled request. Cancellation and processing acquire the same transaction lock. Cancelling a completed request returns 409.

# Architecture

```mermaid
flowchart LR
    Browser["Browser: QRPay workspace"] -->|Same-origin JSON| Next["Next.js App Router and route handlers"]
    Next -->|Allowlisted REST calls| Spring["Spring Boot payment service"]
    Spring -->|JPA transactions and row locks| H2["In-memory H2"]
```

```mermaid
sequenceDiagram
    actor Merchant
    participant UI as QRPay
    participant API as Spring Boot through Next.js
    participant DB as H2
    actor Customer
    Merchant->>UI: Enter amount and generate QR
    UI->>API: Generate request
    API->>DB: Store pending transaction
    API-->>UI: Return reference and PNG
    Customer->>UI: Scan QR or enter reference
    UI->>API: Fetch transaction
    API-->>UI: Return authoritative details
    Customer->>UI: Confirm payment
    UI->>API: Recheck and process reference
    API->>DB: Lock transaction and accounts, check funds, commit
    UI->>API: Reconcile transaction and refresh overview
    API-->>UI: Return completed transaction and balances
```

Next.js renders the landing page and workspace routes. Client components handle interactions. TanStack Query caches server data in memory and refreshes it after writes. React Hook Form and Zod validate the generation form. Radix primitives power the confirmation dialog. Camera and image decoding run locally through a lazy-loaded ZXing browser package. Recharts loads on demand on dashboards. The theme preference is saved in local storage. The creator tab keeps request recovery and cancellation keys in session storage.

The payment service acquires locks in transaction, customer, merchant order and commits the debit, credit and completed state together. A duplicate processing request receives 409. QR generation rolls back the pending record if encoding fails. Creating a QR after a lost generation response can create another pending record. Each record still requires separate confirmation.

History pagination, filtering, sorting, charts and CSV export operate over the latest 500 scoped records. Activity groups completed records by request date because the schema stores only creation time. Balances reflect the full underlying database. The demo supports a single balance denomination.

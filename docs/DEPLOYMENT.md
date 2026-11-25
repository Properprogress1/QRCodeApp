# Local deployment

Use Java 11 and Node.js 24. In one terminal, start Spring Boot on loopback.

```sh
cd qrcode-payment-generator
SERVER_ADDRESS=127.0.0.1 ./mvnw spring-boot:run
```

In another terminal, install and start Next.js.

```sh
cd frontend
cp .env.example .env.local
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open http://localhost:3000. If using another browser origin or port, set QRPAY_ORIGIN to that exact origin. SPRING_BOOT_API_URL points to localhost:8080 by default and is server-only. QRPAY_TIMEOUT_MS defaults to 8000.

With Docker Engine and the Compose plugin available, run `docker compose up --build` from the repository root. The frontend binds to loopback and Spring Boot is reachable only within the Compose network. The images use non-root runtime users. Compose waits for the backend health check before starting Next.js.

For a local production build, run `npm run build` and `npm start` in the frontend. If the workspace reports an unavailable service, verify the Spring port and upstream URL. Use Java 11 if Lombok fails during compilation. For camera access, use localhost or HTTPS and grant browser permission.

Compose configuration validation and registry manifest checks passed for all three base images. The local environment had no Docker Engine connection, so the container startup smoke check is configured in GitHub Actions.

# QRPay frontend

Next.js App Router workspace for simulated QR payments. Use Node.js 24 and npm.

Run `npm ci`, copy `.env.example` to `.env.local`, and run `npm run dev -- --hostname 127.0.0.1` with the Spring Boot backend running. Open http://localhost:3000.

Source lives in `src/app` for routes and the same-origin API, `src/features` for workflows, `src/components` for shared UI, and `src/lib` for API contracts and query definitions. See the [API contract](../docs/API_INTEGRATION.md), [deployment instructions](../docs/DEPLOYMENT.md) and [verification guide](../docs/TESTING.md).

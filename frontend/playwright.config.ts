import { defineConfig, devices } from "@playwright/test";
const frontendPort = process.env.QRPAY_TEST_FRONTEND_PORT ?? "3100";
const origin = `http://localhost:${frontendPort}`;
export default defineConfig({
  timeout: 60000,
  expect: { timeout: 12000 },
  testDir: "./tests/e2e",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: { baseURL: origin, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.PLAYWRIGHT_CHANNEL,
      },
    },
  ],
  webServer: [
    {
      command:
        process.env.QRPAY_TEST_JAR === "1"
          ? "java -jar ../qrcode-payment-generator/target/qr-payment-api-1.0.0.jar"
          : "cd ../qrcode-payment-generator && ./mvnw -B spring-boot:run",
      url: "http://localhost:8181/api/demo/overview",
      timeout: 180000,
      env: {
        SERVER_PORT: "8181",
        SERVER_ADDRESS: "127.0.0.1",
        SPRING_DATASOURCE_URL: "jdbc:h2:mem:qrpay_e2e",
        SPRING_H2_CONSOLE_ENABLED: "false",
      },
    },
    {
      command: "npm run start",
      url: origin,
      timeout: 120000,
      env: {
        PORT: frontendPort,
        QRPAY_ORIGIN: origin,
        SPRING_BOOT_API_URL: "http://localhost:8181",
      },
    },
  ],
});

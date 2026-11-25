"use client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/shared";
import { overviewQuery } from "@/lib/queries";
import pkg from "../../package.json";
export function Settings() {
  const status = useQuery(overviewQuery);
  function setTheme(theme: "light" | "dark") {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("qrpay-theme", theme);
  }
  return (
    <>
      <Heading
        title="Settings"
        description="Workspace appearance and system information."
      />
      <div className="two">
        <section className="panel padded">
          <h2>Appearance</h2>
          <p className="muted">Choose a theme for this browser.</p>
          <div className="actions">
            <Button variant="outline" onClick={() => setTheme("light")}>
              Light theme
            </Button>
            <Button variant="outline" onClick={() => setTheme("dark")}>
              Dark theme
            </Button>
          </div>
        </section>
        <section className="panel padded">
          <h2>System information</h2>
          <dl>
            <dt>Application</dt>
            <dd>QRPay {pkg.version}</dd>
            <dt>Environment</dt>
            <dd>Local demo · Simulated payments</dd>
            <dt>Backend</dt>
            <dd role="status">
              {status.isFetching
                ? "Checking…"
                : status.isSuccess
                  ? "Connected"
                  : "Unavailable"}
            </dd>
          </dl>
          <Button variant="outline" onClick={() => void status.refetch()}>
            Check connection
          </Button>
        </section>
      </div>
    </>
  );
}

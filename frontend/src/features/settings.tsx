"use client";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/shared";
export function Settings() {
  function setTheme(theme: "light" | "dark") {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("qrpay-theme", theme);
  }
  return (
    <>
      <Heading
        title="Settings"
        description="Customize how QRPay looks in this browser."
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
      </div>
    </>
  );
}

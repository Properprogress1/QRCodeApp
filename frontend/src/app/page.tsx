import Link from "next/link";
import {
  ArrowRight,
  FlaskConical,
  QrCode,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { Brand } from "@/components/brand";
export default function Landing() {
  return (
    <div className="landing">
      <header>
        <Brand />
        <nav aria-label="Product navigation">
          <Link href="#how-it-works">How it works</Link>
          <Link href="/dashboard" className="button outline" prefetch={false}>
            Open workspace <ArrowRight size={16} />
          </Link>
        </nav>
      </header>
      <main>
        <section className="hero">
          <div>
            <span className="demo">
              <FlaskConical size={15} /> Demo Environment · Simulated Payments
            </span>
            <h1>
              QR payments,
              <br />
              from scan to receipt.
            </h1>
            <p>
              Generate a payment request, scan its QR code, and follow the
              transaction through to settlement using seeded demo balances.
            </p>
            <Link href="/dashboard" className="button primary" prefetch={false}>
              Explore the workspace <ArrowRight size={17} />
            </Link>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="scan-art">
              <ScanLine size={136} strokeWidth={0.8} />
              <QrCode size={60} strokeWidth={1.1} />
            </div>
          </div>
        </section>
        <section className="how" id="how-it-works">
          <h2>How it works</h2>
          <div className="three">
            <article className="panel">
              <QrCode />
              <h3>Create a payment request</h3>
              <p>
                The merchant enters an amount and the server returns a QR code
                linked to a pending transaction.
              </p>
            </article>
            <article className="panel">
              <ScanLine />
              <h3>Review and confirm</h3>
              <p>
                The customer scans the code or enters the reference, reviews the
                amount and merchant, and explicitly confirms.
              </p>
            </article>
            <article className="panel">
              <ShieldCheck />
              <h3>See the recorded result</h3>
              <p>
                The backend checks the balance, records the simulated transfer,
                and makes a demo receipt available.
              </p>
            </article>
          </div>
        </section>
      </main>
      <footer>
        <Brand />
        <span>Demo balances only. Camera frames stay on your device.</span>
      </footer>
    </div>
  );
}

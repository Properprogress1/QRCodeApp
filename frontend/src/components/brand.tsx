import Link from "next/link";
import { QrCode } from "lucide-react";

export function Brand() {
  return (
    <Link className="brand" href="/">
      <span>
        <QrCode size={21} />
      </span>
      QRPay
    </Link>
  );
}

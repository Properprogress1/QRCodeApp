"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ScanLine, Upload } from "lucide-react";
import type { IScannerControls } from "@zxing/browser";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Heading } from "@/components/shared";
import { decodeReference } from "@/lib/contracts";

export function Scan() {
  const router = useRouter(),
    video = useRef<HTMLVideoElement>(null),
    controls = useRef<IScannerControls | null>(null);
  const scannerSession = useRef({ version: 0, mounted: false });
  const [camera, setCamera] = useState(false),
    [error, setError] = useState(""),
    [manual, setManual] = useState(""),
    [uploading, setUploading] = useState(false);
  useEffect(() => {
    const session = scannerSession.current;
    session.mounted = true;
    return () => {
      session.mounted = false;
      session.version++;
      controls.current?.stop();
    };
  }, []);
  function stop() {
    scannerSession.current.version++;
    controls.current?.stop();
    controls.current = null;
    setCamera(false);
  }
  function review(payload: string) {
    const result = decodeReference(payload);
    if (!result.success) {
      setError(
        "This code does not contain a valid QRPay transaction reference.",
      );
      return;
    }
    stop();
    router.push(`/payment/${result.data}`);
  }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Camera scanning requires a supported browser on localhost or HTTPS.",
      );
      return;
    }
    const session = scannerSession.current;
    const token = ++session.version;
    setError("");
    setCamera(true);
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      if (token !== session.version || !video.current) return;
      const scanner = new BrowserQRCodeReader();
      const result = await scanner.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        video.current,
        (code) => {
          if (code && token === session.version) {
            const value = code.getText();
            stop();
            review(value);
          }
        },
      );
      if (token !== session.version) result.stop();
      else controls.current = result;
    } catch (reason) {
      if (token !== session.version) return;
      stop();
      setError(
        reason instanceof Error && reason.name === "NotAllowedError"
          ? "Camera access was denied. Allow access in browser settings or use another option."
          : "The camera could not start. Check that a camera is available.",
      );
    }
  }
  async function upload(file: File | undefined) {
    if (!file) return;
    stop();
    setError("");
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    ) {
      setError("Choose a PNG, JPEG, or WebP image under 8 MB.");
      return;
    }
    const session = scannerSession.current;
    const token = session.version;
    setUploading(true);
    const url = URL.createObjectURL(file);
    try {
      const bitmap = await createImageBitmap(file);
      const tooLarge = bitmap.width * bitmap.height > 16000000;
      bitmap.close();
      if (tooLarge) throw new Error("Image exceeds pixel limit");
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const result = await new BrowserQRCodeReader().decodeFromImageUrl(url);
      if (token === session.version) review(result.getText());
    } catch {
      if (token === session.version)
        setError("No readable QR code was found in this image.");
    } finally {
      URL.revokeObjectURL(url);
      if (session.mounted) setUploading(false);
    }
  }
  return (
    <>
      <Heading
        title="Scan & pay"
        description="Scan a QR code or enter a reference to review a demo payment."
      />
      <div className="two">
        <section className="panel padded">
          <h2>Scan a QR code</h2>
          <div className="scan-preview">
            {!camera && <ScanLine size={58} />}
            <video
              ref={video}
              muted
              playsInline
              hidden={!camera}
              aria-label="QR scanner camera preview"
            />
          </div>
          <div className="actions">
            <Button onClick={camera ? stop : () => void start()}>
              <Camera size={17} />
              {camera ? "Stop camera" : "Start camera"}
            </Button>
            <label className="button outline file-button">
              <Upload size={17} />
              {uploading ? "Reading image…" : "Upload QR image"}
              <input
                type="file"
                disabled={uploading}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  void upload(e.currentTarget.files?.[0]);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          </div>
          <p className="muted">
            Camera frames and uploaded images stay on this device.
          </p>
        </section>
        <section className="panel padded">
          <h2>Enter a reference</h2>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              setError("");
              review(manual);
            }}
          >
            <label>
              Transaction reference
              <input
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                required
                maxLength={64}
                autoComplete="off"
                placeholder="Paste transaction reference"
              />
            </label>
            <Button>Review payment</Button>
          </form>
        </section>
      </div>
      {error && <ErrorNotice message={error} />}
    </>
  );
}

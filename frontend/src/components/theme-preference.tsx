"use client";
import { useEffect } from "react";

export function ThemePreference() {
  useEffect(() => {
    const preference = localStorage.getItem("qrpay-theme");
    document.documentElement.dataset.theme =
      preference === "dark" ? "dark" : "light";
  }, []);
  return null;
}

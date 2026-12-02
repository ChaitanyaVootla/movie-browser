"use client";

import { useState } from "react";

interface ShareButtonProps {
  title: string;
  text: string;
  /** Path on this site (may carry a query); the origin is added in the browser. */
  path: string;
  className?: string;
  label?: string;
}

/** Native share sheet where there is one; otherwise copies the text and link. */
export function ShareButton({ title, text, path, className, label = "Share this" }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}${path}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // The person closed the share sheet, or the clipboard is blocked. Nothing to report.
    }
  }

  return (
    <button type="button" onClick={share} className={className} aria-live="polite">
      {copied ? "Copied" : label}
    </button>
  );
}

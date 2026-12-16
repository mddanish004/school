"use client";

import { waLink } from "@/lib/format";

export function showLoading(on: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("vm-loading", { detail: on }));
}

export function toast(message: string, tone?: "success" | "danger" | "") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("vm-toast", { detail: { message, tone } })
  );
}

export async function apiRequest<T = Record<string, unknown>>(
  url: string,
  options?: RequestInit
): Promise<{ ok: boolean; status: number; data: T & { status?: string; message?: string; error?: string } }> {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body && !(options.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(options?.headers || {}),
    },
  });
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return {
    ok: res.ok,
    status: res.status,
    data: data as T & { status?: string; message?: string; error?: string },
  };
}

export function printHtml(html: string) {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Allow pop-ups to print.");
    return;
  }
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function sendPdfOnWhatsApp({
  pdfUrl,
  filename,
  phone,
  countryCode,
  message,
}: {
  pdfUrl: string;
  filename: string;
  phone?: string;
  countryCode?: string;
  message: string;
}): Promise<void> {
  let file: File;
  try {
    const res = await fetch(pdfUrl);
    if (!res.ok) throw new Error("PDF request failed");
    file = new File([await res.blob()], filename, { type: "application/pdf" });
  } catch {
    toast("Could not generate the PDF.", "danger");
    return;
  }

  if (
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], text: message, title: filename });
      return;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
    }
  }

  // Desktop browsers cannot attach files to wa.me links, so download the PDF and open the parent's chat.
  const blobUrl = URL.createObjectURL(file);
  const download = document.createElement("a");
  download.href = blobUrl;
  download.download = filename;
  document.body.appendChild(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

  const chat = document.createElement("a");
  chat.href = phone
    ? waLink(phone, message, countryCode)
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  chat.target = "_blank";
  chat.rel = "noopener noreferrer";
  document.body.appendChild(chat);
  chat.click();
  chat.remove();
  toast("PDF downloaded. Attach it in the WhatsApp chat.", "success");
}

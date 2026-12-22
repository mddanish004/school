"use client";

import { phoneDigits, waLink } from "@/lib/format";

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
  const isWindows = /Windows/i.test(navigator.userAgent);
  // Copied before the async fetch so the clipboard call still has user activation.
  const clip = isWindows && navigator.clipboard
    ? navigator.clipboard.writeText(message).then(() => true, () => false)
    : Promise.resolve(false);

  let file: File;
  try {
    const res = await fetch(pdfUrl);
    if (!res.ok) throw new Error("PDF request failed");
    file = new File([await res.blob()], filename, { type: "application/pdf" });
  } catch {
    toast("Could not generate the PDF.", "danger");
    return;
  }

  // Windows share sheet drops the recipient and message when sharing to WhatsApp Desktop.
  if (
    !isWindows &&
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

  // wa.me cannot attach files, so download the PDF and open the parent's chat.
  const blobUrl = URL.createObjectURL(file);
  const download = document.createElement("a");
  download.href = blobUrl;
  download.download = filename;
  document.body.appendChild(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

  if (isWindows) {
    const digits = phoneDigits(phone, countryCode);
    const openApp = (url: string) => {
      const a = document.createElement("a");
      a.href = url;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    if (digits) {
      // WhatsApp Desktop on Windows drops text for new chats; send the chat, then the prefilled text.
      openApp(`whatsapp://send?phone=${digits}`);
      setTimeout(
        () =>
          openApp(
            `whatsapp://send?phone=${digits}&text=${encodeURIComponent(message)}`
          ),
        1500
      );
    } else {
      openApp(`whatsapp://send?text=${encodeURIComponent(message)}`);
    }
    void clip.then((copied) =>
      toast(
        copied
          ? "PDF downloaded and message copied. Attach the PDF in the parent's WhatsApp chat."
          : "PDF downloaded and parent's chat opened. Attach the PDF in the chat.",
        "success"
      )
    );
    return;
  }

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

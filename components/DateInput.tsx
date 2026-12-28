"use client";

import { useRef, type InputHTMLAttributes, type MouseEvent } from "react";
import { dmy } from "@/lib/format";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value"> & {
  value?: string | number | readonly string[];
};

export default function DateInput({
  value = "",
  className = "",
  style,
  onClick,
  ...props
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const iso = Array.isArray(value) ? value[0] || "" : String(value ?? "");
  const fullWidth =
    className.includes("w-full") ||
    className.includes("ui-input") ||
    className.includes("block");

  function handleClick(e: MouseEvent<HTMLInputElement>) {
    onClick?.(e);
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  return (
    <div
      className={`relative ${fullWidth ? "w-full" : "inline-block"}`}
      style={style}
    >
      <input
        type="text"
        readOnly
        tabIndex={-1}
        aria-hidden="true"
        value={dmy(iso)}
        placeholder="DD/MM/YYYY"
        className={`${className} pr-9`}
      />
      <input
        {...props}
        ref={inputRef}
        type="date"
        value={iso}
        onClick={handleClick}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      <i
        className="fa-solid fa-calendar-days pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400"
        aria-hidden="true"
      />
    </div>
  );
}

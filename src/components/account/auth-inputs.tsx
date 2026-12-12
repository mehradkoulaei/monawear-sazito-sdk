"use client";

import { useRef, useState, type ComponentProps } from "react";
import { Clipboard, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ACCOUNT_OTP_LENGTH } from "@/lib/account-otp";
import { toFaDigits } from "@/lib/utils";
import styles from "./account-interactions.module.css";

export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type" | "className" | "dir">) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={styles.password} data-visible={visible}>
      <Input {...props} type={visible ? "text" : "password"} dir="ltr" className="pe-12 text-left" spellCheck={false} autoCapitalize="none" />
      <button
        type="button"
        aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
        aria-controls={props.id}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((open) => !open)}
        className={styles.passwordToggle}
      >
        <Eye size={19} aria-hidden="true" />
        <EyeOff size={19} aria-hidden="true" />
      </button>
    </div>
  );
}

function otpDigits(text: string) {
  const localizedDigits = "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹";
  return text.replace(/[۰-۹٠-٩]/g, (digit) => String(localizedDigits.indexOf(digit) % 10)).replace(/[^0-9]/g, "");
}

export function OtpInput({ value, onChange, invalid }: { value: string; onChange: (value: string) => void; invalid: boolean }) {
  const [caret, setCaret] = useState(0);
  const [pasteHint, setPasteHint] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function pasteCode(text: string) {
    const code = otpDigits(text);
    if (code.length !== ACCOUNT_OTP_LENGTH) return false;
    setPasteHint("");
    setCaret(ACCOUNT_OTP_LENGTH);
    onChange(code);
    return true;
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard?.readText();
      if (text !== undefined) {
        if (!pasteCode(text)) setPasteHint("کد ۶ رقمی را از پیامک کپی کنید");
        inputRef.current?.focus({ preventScroll: true });
        return;
      }
    } catch {
      // Native Paste remains available when clipboard access is denied.
    }
    setPasteHint("روی خانه‌های کد نگه دارید و «چسباندن» را بزنید");
    inputRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className={styles.otp}>
      <div className={styles.otpField} dir="ltr" data-otp-input data-invalid={invalid || undefined}>
        <input
          ref={inputRef}
          id="otp"
          type="text"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern={`[0-9]{${ACCOUNT_OTP_LENGTH}}`}
          aria-invalid={invalid || undefined}
          value={value}
          onPaste={(event) => {
            if (pasteCode(event.clipboardData.getData("text"))) event.preventDefault();
          }}
          onSelect={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
          onChange={(event) => {
            const input = event.currentTarget;
            const code = otpDigits(input.value).slice(0, ACCOUNT_OTP_LENGTH);
            setPasteHint("");
            setCaret(otpDigits(input.value.slice(0, input.selectionStart ?? input.value.length)).length);
            onChange(code);
          }}
          required
          autoFocus
        />
        <div className={styles.otpSlots} aria-hidden="true">
          {Array.from({ length: ACCOUNT_OTP_LENGTH }, (_, index) => (
            <span key={index} className={styles.otpCell} data-active={index === Math.min(caret, ACCOUNT_OTP_LENGTH - 1) || undefined}>
              {value[index] ? <span key={value[index]} className={styles.otpDigit}>{toFaDigits(value[index])}</span> : "·"}
            </span>
          ))}
        </div>
      </div>
      <button type="button" onClick={pasteFromClipboard} className="mx-auto mt-1 flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-burgundy hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-burgundy">
        <Clipboard size={16} strokeWidth={1.5} aria-hidden="true" />
        چسباندن کد
      </button>
      {pasteHint && <p role="status" className="text-center text-xs leading-5 text-muted-foreground">{pasteHint}</p>}
    </div>
  );
}

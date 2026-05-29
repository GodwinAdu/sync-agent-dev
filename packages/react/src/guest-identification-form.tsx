"use client";
import { useState, useCallback, type FormEvent, type CSSProperties } from "react";
import {
  validateName,
  validateEmail,
  validateGuestForm,
  generateGuestIdentifier,
  type GuestIdentity,
  type GuestFormConfig,
} from "@syncagent/js";

export interface GuestIdentificationFormProps {
  onSubmit: (identity: GuestIdentity) => void;
  className?: string;
  config?: GuestFormConfig;
}

export function GuestIdentificationForm({
  onSubmit,
  className,
  config,
}: GuestIdentificationFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focused, setFocused] = useState<string | null>(null);

  const title = config?.title ?? "Welcome 👋";
  const subtitle = config?.subtitle ?? "Tell us a bit about yourself to get started";
  const submitButtonText = config?.submitButtonText ?? "Start Conversation";
  const namePlaceholder = config?.namePlaceholder ?? "Your name";
  const emailPlaceholder = config?.emailPlaceholder ?? "your@email.com";
  const phonePlaceholder = config?.phonePlaceholder ?? "Phone number (optional)";

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const validation = validateGuestForm({ name, email, phone: phone || undefined });
      if (!validation.valid) {
        setErrors(validation.errors);
        return;
      }
      setErrors({});
      const guestId = generateGuestIdentifier(email);
      const identity: GuestIdentity = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        guestId,
      };
      onSubmit(identity);
    },
    [name, email, phone, onSubmit]
  );

  const containerStyle: CSSProperties = {
    flex: 1, display: "flex", flexDirection: "column",
    justifyContent: "center", padding: "28px 24px",
    gap: "20px",
  };

  const titleStyle: CSSProperties = {
    fontSize: "20px", fontWeight: 700, color: "#0f172a",
    margin: 0, letterSpacing: "-0.02em", lineHeight: 1.3,
  };

  const subtitleStyle: CSSProperties = {
    fontSize: "13.5px", color: "#64748b", margin: 0,
    lineHeight: 1.5, marginTop: "-4px",
  };

  const fieldGroupStyle: CSSProperties = {
    display: "flex", flexDirection: "column", gap: "14px",
  };

  const getInputStyle = (field: string, hasError: boolean): CSSProperties => ({
    width: "100%", padding: "11px 14px", fontSize: "13.5px",
    lineHeight: 1.5, color: "#1e293b",
    background: focused === field ? "#fff" : "#f8fafc",
    border: `2px solid ${hasError ? "#ef4444" : focused === field ? "#6366f1" : "#e2e8f0"}`,
    borderRadius: "10px", outline: "none",
    transition: "all 0.2s ease",
    boxShadow: focused === field ? "0 0 0 3px rgba(99, 102, 241, 0.08)" : "none",
    boxSizing: "border-box" as const,
  });

  const labelStyle: CSSProperties = {
    fontSize: "12px", fontWeight: 600, color: "#475569",
    marginBottom: "4px", display: "block", letterSpacing: "0.01em",
  };

  const errorStyle: CSSProperties = {
    fontSize: "11.5px", color: "#ef4444", marginTop: "3px",
    display: "flex", alignItems: "center", gap: "4px",
  };

  const buttonStyle: CSSProperties = {
    width: "100%", padding: "12px 20px", fontSize: "14px",
    fontWeight: 600, color: "#fff", border: "none",
    borderRadius: "10px", cursor: "pointer",
    background: "linear-gradient(135deg, #6366f1, #4f46e5)",
    boxShadow: "0 4px 14px rgba(99, 102, 241, 0.35), 0 1px 3px rgba(0,0,0,0.08)",
    transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
    outline: "none", marginTop: "4px",
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={className}
      noValidate
      aria-label="Guest identification form"
      style={containerStyle}
    >
      <div>
        <h2 style={titleStyle}>{title}</h2>
        <p style={subtitleStyle}>{subtitle}</p>
      </div>

      <div style={fieldGroupStyle}>
        <div>
          <label htmlFor="guest-name" style={labelStyle}>Name</label>
          <input
            id="guest-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            onFocus={() => setFocused("name")}
            onBlur={() => setFocused(null)}
            placeholder={namePlaceholder}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "guest-name-error" : undefined}
            style={getInputStyle("name", !!errors.name)}
          />
          {errors.name && (
            <span id="guest-name-error" role="alert" style={errorStyle}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#ef4444"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01" stroke="#fff" strokeWidth="2" strokeLinecap="round"/></svg>
              {errors.name}
            </span>
          )}
        </div>


        <div>
          <label htmlFor="guest-email" style={labelStyle}>Email</label>
          <input
            id="guest-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onFocus={() => setFocused("email")}
            onBlur={() => setFocused(null)}
            placeholder={emailPlaceholder}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "guest-email-error" : undefined}
            style={getInputStyle("email", !!errors.email)}
          />
          {errors.email && (
            <span id="guest-email-error" role="alert" style={errorStyle}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#ef4444"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01" stroke="#fff" strokeWidth="2" strokeLinecap="round"/></svg>
              {errors.email}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="guest-phone" style={labelStyle}>Phone <span style={{ fontWeight: 400, color: "#94a3b8" }}>(optional)</span></label>
          <input
            id="guest-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onFocus={() => setFocused("phone")}
            onBlur={() => setFocused(null)}
            placeholder={phonePlaceholder}
            style={getInputStyle("phone", false)}
          />
        </div>
      </div>

      <button
        type="submit"
        style={buttonStyle}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-1px)";
          e.currentTarget.style.boxShadow = "0 6px 20px rgba(99, 102, 241, 0.4), 0 2px 6px rgba(0,0,0,0.1)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow = "0 4px 14px rgba(99, 102, 241, 0.35), 0 1px 3px rgba(0,0,0,0.08)";
        }}
        onMouseDown={(e) => { e.currentTarget.style.transform = "translateY(0) scale(0.98)"; }}
        onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-1px) scale(1)"; }}
      >
        {submitButtonText}
      </button>
    </form>
  );
}

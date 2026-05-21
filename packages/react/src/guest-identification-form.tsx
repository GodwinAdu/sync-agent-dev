"use client";
import { useState, useCallback, type FormEvent } from "react";
import {
  validateName,
  validateEmail,
  validateGuestForm,
  generateGuestIdentifier,
  type GuestIdentity,
  type GuestFormConfig,
} from "@syncagent/js";

/**
 * Props for the GuestIdentificationForm component.
 */
export interface GuestIdentificationFormProps {
  /** Called when the form is successfully submitted with a valid GuestIdentity */
  onSubmit: (identity: GuestIdentity) => void;
  /** Custom CSS class for the form container */
  className?: string;
  /** Form text customization */
  config?: GuestFormConfig;
}

/**
 * A self-contained guest identification form that collects name, email, and
 * optionally phone number from anonymous visitors before starting a chat session.
 *
 * Validates inputs on submit and calls `onSubmit` with a complete GuestIdentity
 * (including a generated guest identifier) when all required fields are valid.
 *
 * @example
 * <GuestIdentificationForm
 *   onSubmit={(identity) => identifyGuest(identity)}
 *   config={{ title: "Hi there!", submitButtonText: "Let's go" }}
 *   className="my-form"
 * />
 */
export function GuestIdentificationForm({
  onSubmit,
  className,
  config,
}: GuestIdentificationFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const title = config?.title ?? "Welcome";
  const subtitle =
    config?.subtitle ?? "Please introduce yourself to get started";
  const submitButtonText = config?.submitButtonText ?? "Start Chat";
  const namePlaceholder = config?.namePlaceholder ?? "Your name";
  const emailPlaceholder = config?.emailPlaceholder ?? "Your email";
  const phonePlaceholder = config?.phonePlaceholder ?? "Your phone (optional)";

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();

      const validation = validateGuestForm({ name, email, phone: phone || undefined });

      if (!validation.valid) {
        setErrors(validation.errors);
        return;
      }

      // Clear errors and generate identity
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

  return (
    <form
      onSubmit={handleSubmit}
      className={className}
      noValidate
      aria-label="Guest identification form"
    >
      <h2>{title}</h2>
      <p>{subtitle}</p>

      <div>
        <label htmlFor="guest-name">Name</label>
        <input
          id="guest-name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={namePlaceholder}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "guest-name-error" : undefined}
        />
        {errors.name && (
          <span id="guest-name-error" role="alert">
            {errors.name}
          </span>
        )}
      </div>

      <div>
        <label htmlFor="guest-email">Email</label>
        <input
          id="guest-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={emailPlaceholder}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "guest-email-error" : undefined}
        />
        {errors.email && (
          <span id="guest-email-error" role="alert">
            {errors.email}
          </span>
        )}
      </div>

      <div>
        <label htmlFor="guest-phone">Phone</label>
        <input
          id="guest-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={phonePlaceholder}
        />
      </div>

      <button type="submit">{submitButtonText}</button>
    </form>
  );
}

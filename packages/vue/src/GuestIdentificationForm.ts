import { defineComponent, ref, computed, h, type PropType } from "vue";
import {
  validateGuestForm,
  generateGuestIdentifier,
  type GuestFormConfig,
  type GuestIdentity,
} from "@syncagent/js";

/**
 * Props for the GuestIdentificationForm component.
 */
export interface GuestIdentificationFormProps {
  /** Form text customization */
  config?: GuestFormConfig;
  /** Custom CSS class for the form container */
  className?: string;
}

/**
 * A self-contained guest identification form that collects name, email, and
 * optionally phone number from anonymous visitors before starting a chat session.
 *
 * Validates inputs on submit using `validateGuestForm` from `@syncagent/js` and
 * emits a `submit` event with a complete GuestIdentity (including generated guest
 * identifier) when all required fields are valid.
 *
 * @example
 * ```vue
 * <GuestIdentificationForm
 *   :config="{ title: 'Hi there!', submitButtonText: 'Let\'s go' }"
 *   class-name="my-form"
 *   @submit="(identity) => identifyGuest(identity)"
 * />
 * ```
 */
export const GuestIdentificationForm = defineComponent({
  name: "GuestIdentificationForm",
  props: {
    config: {
      type: Object as PropType<GuestFormConfig>,
      default: undefined,
    },
    className: {
      type: String,
      default: undefined,
    },
  },
  emits: {
    submit: (identity: GuestIdentity) => !!identity,
  },
  setup(props, { emit }) {
    const name = ref("");
    const email = ref("");
    const phone = ref("");
    const errors = ref<Record<string, string>>({});

    const title = computed(() => props.config?.title ?? "Welcome");
    const subtitle = computed(
      () => props.config?.subtitle ?? "Please introduce yourself to get started"
    );
    const submitButtonText = computed(
      () => props.config?.submitButtonText ?? "Start Chat"
    );
    const namePlaceholder = computed(
      () => props.config?.namePlaceholder ?? "Your name"
    );
    const emailPlaceholder = computed(
      () => props.config?.emailPlaceholder ?? "Your email"
    );
    const phonePlaceholder = computed(
      () => props.config?.phonePlaceholder ?? "Your phone (optional)"
    );

    function handleSubmit(e: Event) {
      e.preventDefault();

      const validation = validateGuestForm({
        name: name.value,
        email: email.value,
        phone: phone.value || undefined,
      });

      if (!validation.valid) {
        errors.value = validation.errors;
        return;
      }

      // Clear errors and generate identity
      errors.value = {};
      const guestId = generateGuestIdentifier(email.value);
      const identity: GuestIdentity = {
        name: name.value.trim(),
        email: email.value.trim(),
        phone: phone.value.trim() || null,
        guestId,
      };

      emit("submit", identity);
    }

    return () =>
      h(
        "form",
        {
          class: props.className,
          novalidate: true,
          "aria-label": "Guest identification form",
          onSubmit: handleSubmit,
        },
        [
          h("h2", null, title.value),
          h("p", null, subtitle.value),

          // Name field
          h("div", null, [
            h("label", { for: "guest-name" }, "Name"),
            h("input", {
              id: "guest-name",
              type: "text",
              required: true,
              value: name.value,
              placeholder: namePlaceholder.value,
              "aria-invalid": !!errors.value.name,
              "aria-describedby": errors.value.name
                ? "guest-name-error"
                : undefined,
              onInput: (e: Event) => {
                name.value = (e.target as HTMLInputElement).value;
              },
            }),
            errors.value.name
              ? h(
                  "span",
                  { id: "guest-name-error", role: "alert" },
                  errors.value.name
                )
              : null,
          ]),

          // Email field
          h("div", null, [
            h("label", { for: "guest-email" }, "Email"),
            h("input", {
              id: "guest-email",
              type: "email",
              required: true,
              value: email.value,
              placeholder: emailPlaceholder.value,
              "aria-invalid": !!errors.value.email,
              "aria-describedby": errors.value.email
                ? "guest-email-error"
                : undefined,
              onInput: (e: Event) => {
                email.value = (e.target as HTMLInputElement).value;
              },
            }),
            errors.value.email
              ? h(
                  "span",
                  { id: "guest-email-error", role: "alert" },
                  errors.value.email
                )
              : null,
          ]),

          // Phone field
          h("div", null, [
            h("label", { for: "guest-phone" }, "Phone"),
            h("input", {
              id: "guest-phone",
              type: "tel",
              value: phone.value,
              placeholder: phonePlaceholder.value,
              onInput: (e: Event) => {
                phone.value = (e.target as HTMLInputElement).value;
              },
            }),
          ]),

          // Submit button
          h("button", { type: "submit" }, submitButtonText.value),
        ]
      );
  },
});

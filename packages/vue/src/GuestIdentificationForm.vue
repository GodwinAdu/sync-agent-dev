<!--
  GuestIdentificationForm — Vue 3 Single File Component

  This SFC is the template-based version of the GuestIdentificationForm component.
  The runtime implementation is in GuestIdentificationForm.ts (using defineComponent + h())
  for compatibility with the tsup build system.

  Usage:
  <GuestIdentificationForm
    :config="{ title: 'Hi there!', submitButtonText: 'Let\'s go' }"
    class-name="my-form"
    @submit="(identity) => identifyGuest(identity)"
  />
-->
<template>
  <form
    :class="className"
    novalidate
    aria-label="Guest identification form"
    @submit.prevent="handleSubmit"
  >
    <h2>{{ title }}</h2>
    <p>{{ subtitle }}</p>

    <div>
      <label for="guest-name">Name</label>
      <input
        id="guest-name"
        v-model="name"
        type="text"
        required
        :placeholder="namePlaceholder"
        :aria-invalid="!!errors.name"
        :aria-describedby="errors.name ? 'guest-name-error' : undefined"
      />
      <span v-if="errors.name" id="guest-name-error" role="alert">
        {{ errors.name }}
      </span>
    </div>

    <div>
      <label for="guest-email">Email</label>
      <input
        id="guest-email"
        v-model="email"
        type="email"
        required
        :placeholder="emailPlaceholder"
        :aria-invalid="!!errors.email"
        :aria-describedby="errors.email ? 'guest-email-error' : undefined"
      />
      <span v-if="errors.email" id="guest-email-error" role="alert">
        {{ errors.email }}
      </span>
    </div>

    <div>
      <label for="guest-phone">Phone</label>
      <input
        id="guest-phone"
        v-model="phone"
        type="tel"
        :placeholder="phonePlaceholder"
      />
    </div>

    <button type="submit">{{ submitButtonText }}</button>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import {
  validateGuestForm,
  generateGuestIdentifier,
  type GuestFormConfig,
  type GuestIdentity,
} from "@syncagent/js";

export interface GuestIdentificationFormProps {
  /** Form text customization */
  config?: GuestFormConfig;
  /** Custom CSS class for the form container */
  className?: string;
}

const props = defineProps<GuestIdentificationFormProps>();

const emit = defineEmits<{
  submit: [identity: GuestIdentity];
}>();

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

function handleSubmit() {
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
</script>

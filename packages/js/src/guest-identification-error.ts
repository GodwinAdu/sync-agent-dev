/**
 * Thrown when customerChat() is called without guest identification in guest mode.
 * Framework layers catch this error to display the guest identification form.
 */
export class GuestIdentificationRequiredError extends Error {
  constructor() {
    super("Guest identification required before sending messages");
    this.name = "GuestIdentificationRequiredError";
  }
}

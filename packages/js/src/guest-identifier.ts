/**
 * Create an identifier for a guest. It is random and is kept in the browser.
 *
 * It is not made from the email address: a guest's address isn't verified, so
 * anyone could type someone else's and be shown that person's conversation.
 */
export function generateGuestIdentifier(_email?: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `guest_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

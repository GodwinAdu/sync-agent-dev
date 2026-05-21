/**
 * FNV-1a 32-bit hash function.
 * Produces a deterministic, non-cryptographic hash suitable for generating compact identifiers.
 */
function fnv1a32(input: string): number {
  const FNV_OFFSET_BASIS = 0x811c9dc5;
  const FNV_PRIME = 0x01000193;

  let hash = FNV_OFFSET_BASIS;

  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }

  // Ensure unsigned 32-bit integer
  return hash >>> 0;
}

/**
 * Generate a deterministic guest identifier from an email address.
 *
 * Applies FNV-1a 32-bit hash to the lowercase-trimmed email and returns
 * a string in the format: "guest_" + hex hash.
 *
 * This is a pure function with no side effects.
 *
 * @param email - The guest's email address
 * @returns A deterministic identifier string prefixed with "guest_"
 */
export function generateGuestIdentifier(email: string): string {
  const normalized = email.trim().toLowerCase();
  const hash = fnv1a32(normalized);
  return `guest_${hash.toString(16)}`;
}

/** Parse JSON from outside, or null when it isn't valid. */
export function parseJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

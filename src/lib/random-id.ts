const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/**
 * Random lowercase base-36 string for local record IDs, from the Web Crypto
 * CSPRNG (Math.random is predictable). 256 % 36 bias is negligible for IDs.
 */
export function randomSuffix(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
  return out;
}

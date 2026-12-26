// Sealed (encrypted + authenticated) tokens. The agent API keeps no state of its
// own: client ids, authorization codes and tokens carry their data inside them.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type SealKind = "client" | "code" | "access" | "refresh";

const PREFIX: Record<SealKind, string> = {
  client: "lcc_",
  code: "lcd_",
  access: "lca_",
  refresh: "lcr_",
};

export function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function keyFor(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function seal(secret: string, kind: SealKind, data: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(kind) },
    await keyFor(secret),
    encoder.encode(JSON.stringify(data)),
  );
  const out = new Uint8Array(iv.length + cipher.byteLength);
  out.set(iv);
  out.set(new Uint8Array(cipher), iv.length);
  return PREFIX[kind] + base64url(out);
}

/** Returns null for anything that was not sealed by us, for this purpose. */
export async function open<T>(secret: string, kind: SealKind, token: string): Promise<T | null> {
  if (!token.startsWith(PREFIX[kind])) return null;
  try {
    const bytes = fromBase64url(token.slice(PREFIX[kind].length));
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.subarray(0, 12), additionalData: encoder.encode(kind) },
      await keyFor(secret),
      bytes.subarray(12),
    );
    return JSON.parse(decoder.decode(plain)) as T;
  } catch {
    return null;
  }
}

export async function sha256base64url(text: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text))));
}

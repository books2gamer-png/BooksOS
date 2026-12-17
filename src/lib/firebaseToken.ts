import crypto from "crypto";

export interface VerifiedFirebaseToken {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
}

const GOOGLE_SECURETOKEN_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;

function decodeBase64UrlToBuffer(input: string): Buffer {
  const norm = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
  return Buffer.from(norm + pad, "base64");
}

function parseJsonPart<T>(b64Url: string): T {
  const json = decodeBase64UrlToBuffer(b64Url).toString("utf8");
  return JSON.parse(json) as T;
}

export async function fetchGoogleSecureTokenCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCerts.expiresAtMs) {
    return cachedCerts.certs;
  }

  const resp = await fetch(GOOGLE_SECURETOKEN_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase Auth certificates (${resp.status})`);
  }

  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 300;
  cachedCerts = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
}

/**
 * Cryptographically verifies a Firebase ID token RS256 JWT against supplied PEM certs
 * (or Google's public securetoken X.509 certificates when omitted).
 * Does not require IAM or Firebase Admin service-account credentials.
 */
export async function verifyFirebaseIdToken(
  token: string,
  expectedProjectId: string,
  options?: {
    certsOverride?: Record<string, string>;
    nowSec?: number;
  }
): Promise<VerifiedFirebaseToken> {
  if (!token || typeof token !== "string") {
    throw new Error("Missing Firebase ID token.");
  }
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed JWT format.");
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  const header = parseJsonPart<{ alg?: string; kid?: string }>(headerPart);
  const payload = parseJsonPart<{
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  }>(payloadPart);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Invalid Firebase token algorithm or missing key ID.");
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;

  if (payload.aud !== expectedProjectId) {
    throw new Error("Firebase token audience mismatch.");
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error("Firebase token issuer mismatch.");
  }
  if (typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error("Firebase token missing valid subject UID.");
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Firebase token expired.");
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
    throw new Error("Firebase token issued-at time is invalid.");
  }
  if (typeof payload.auth_time === "number" && payload.auth_time > nowSec + 300) {
    throw new Error("Firebase token auth_time is in the future.");
  }

  let certs = options?.certsOverride;
  if (!certs) {
    certs = await fetchGoogleSecureTokenCerts(false);
    if (!certs[header.kid]) {
      certs = await fetchGoogleSecureTokenCerts(true);
    }
  }

  const pem = certs[header.kid];
  if (!pem) {
    throw new Error("Firebase token signed by unknown key ID.");
  }

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerPart}.${payloadPart}`);
  verifier.end();
  const signatureBytes = decodeBase64UrlToBuffer(signaturePart);
  const signatureOk = verifier.verify(pem, signatureBytes);

  if (!signatureOk) {
    throw new Error("Firebase token signature verification failed.");
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === "string" ? payload.email : null,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === "string" ? payload.name : null,
    iss: payload.iss,
    aud: payload.aud,
    exp: payload.exp,
    iat: payload.iat,
  };
}

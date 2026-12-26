import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, generateTotpSecret, otpauthUri, totpAt, verifyTotp } from "@/lib/security/totp";

// Vecteurs RFC 6238 (SHA1, 6 chiffres).
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // "12345678901234567890"

describe("TOTP RFC 6238", () => {
  it("produit les codes de référence RFC 6238 (T = floor(Unix/30))", () => {
    expect(totpAt(RFC_SECRET, 1)).toBe("287082"); // Unix 59 s
    expect(totpAt(RFC_SECRET, 37_037_036)).toBe("081804"); // Unix 1111111109 s
    expect(totpAt(RFC_SECRET, 37_037_037)).toBe("050471"); // Unix 1111111111 s
    expect(totpAt(RFC_SECRET, 41_152_263)).toBe("005924"); // Unix 1234567890 s
  });

  it("encode et décode la base32", () => {
    expect(base32Encode(Buffer.from("12345678901234567890"))).toBe(RFC_SECRET);
    expect(base32Decode(RFC_SECRET).toString()).toBe("12345678901234567890");
  });

  it("accepte le code courant et les fenêtres adjacentes, refuse un code erroné", () => {
    const secret = generateTotpSecret();
    const nowMs = 1_700_000_000_000;
    const code = totpAt(secret, Math.floor(nowMs / 30_000));
    expect(verifyTotp(secret, code, { nowMs })).toBe(true);
    expect(verifyTotp(secret, code, { nowMs: nowMs - 30_000 })).toBe(true);
    expect(verifyTotp(secret, "000000", { nowMs, window: 0 })).not.toBe(true);
    expect(verifyTotp(secret, "abc", { nowMs })).toBe(false);
  });

  it("génère une URI otpauth valide", () => {
    expect(otpauthUri(RFC_SECRET, "user@paystone.local")).toContain("otpauth://totp/Paystone%3Auser%40paystone.local");
  });
});

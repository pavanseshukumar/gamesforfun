import {
  CODE_LENGTH,
  isValidEmail,
  nameFromEmail,
  normalizeEmail,
  requestCode,
  verifyCode,
} from "../src/lib/auth";
import { useGameStore } from "../src/store/useGameStore";

const fast = { delay: 0 };

describe("email helpers", () => {
  test("validates and normalises addresses", () => {
    expect(isValidEmail("Sam.Lee@Gmail.com ")).toBe(true);
    expect(isValidEmail("sam@gmail")).toBe(false);
    expect(isValidEmail("not an email")).toBe(false);
    expect(normalizeEmail("  Sam.Lee@Gmail.COM ")).toBe("sam.lee@gmail.com");
  });

  test("suggests a first name from the address", () => {
    expect(nameFromEmail("sam.lee99@gmail.com")).toBe("Sam");
    expect(nameFromEmail("123@gmail.com")).toBe("");
    expect(nameFromEmail(undefined)).toBe("");
    expect(nameFromEmail("abcdefghijklmnopqrstuvwxyz@x.io")).toHaveLength(14);
  });
});

describe("one-time codes (demo mode)", () => {
  test("a sent code signs the player in once", async () => {
    const sent = await requestCode("Kid@Gmail.com", fast);
    expect(sent.ok).toBe(true);
    expect(sent.demoCode).toMatch(new RegExp(`^\\d{${CODE_LENGTH}}$`));

    const res = await verifyCode("kid@gmail.com", sent.demoCode, fast);
    expect(res).toMatchObject({ ok: true, account: { email: "kid@gmail.com" } });
    // Codes are single-use.
    expect((await verifyCode("kid@gmail.com", sent.demoCode, fast)).ok).toBe(false);
  });

  test("wrong codes fail, and too many tries lock the code", async () => {
    const { demoCode } = await requestCode("a@b.co", fast);
    const wrong = demoCode === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) expect((await verifyCode("a@b.co", wrong, fast)).ok).toBe(false);
    expect((await verifyCode("a@b.co", demoCode, fast)).error).toMatch(/Too many/);
  });

  test("codes expire and bad addresses are refused", async () => {
    const t = 1_000_000;
    const { demoCode } = await requestCode("late@b.co", { ...fast, now: t });
    const res = await verifyCode("late@b.co", demoCode, { ...fast, now: t + 11 * 60 * 1000 });
    expect(res.error).toMatch(/expired/);
    expect((await requestCode("nope", fast)).ok).toBe(false);
  });
});

describe("account in the store", () => {
  test("sign in and out without touching progress", () => {
    const s = useGameStore.getState();
    s.setAccount({ email: "kid@gmail.com", signedInAt: 1 });
    expect(useGameStore.getState().account.email).toBe("kid@gmail.com");
    s.resetStats();
    expect(useGameStore.getState().account).not.toBeNull();
    s.signOut();
    expect(useGameStore.getState().account).toBeNull();
  });
});

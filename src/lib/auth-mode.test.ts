// specs/tanda-flujos CA4: «Empezar» opens /auth in create-account mode; a plain visit stays «Entrar».
import { describe, expect, it } from "vitest";
import { authModeFromSearch } from "@/lib/auth-mode";

describe("authModeFromSearch", () => {
  it("crear → up", () => expect(authModeFromSearch({ modo: "crear" })).toBe("up"));
  it("nothing or anything else → in", () => {
    expect(authModeFromSearch({})).toBe("in");
    expect(authModeFromSearch({ modo: "otro" })).toBe("in");
  });
});

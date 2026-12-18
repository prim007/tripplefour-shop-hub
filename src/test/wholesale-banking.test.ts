import { describe, expect, it, vi } from "vitest";
import { wholesaleBankingResponse } from "../../supabase/functions/_shared/wholesale-banking";

describe("wholesale banking access", () => {
  it("denies signed-out visitors without checking membership", async () => {
    const approved = vi.fn();
    const result = await wholesaleBankingResponse(async () => null, approved);
    expect(result.status).toBe(401);
    expect(result.body.account_number).toBeUndefined();
    expect(approved).not.toHaveBeenCalled();
  });
  it("denies signed-in users who are not approved partners", async () => {
    const result = await wholesaleBankingResponse(async () => "unapproved", async () => false);
    expect(result.status).toBe(403);
    expect(result.body.account_number).toBeUndefined();
  });
  it("releases banking details only after checking the verified user", async () => {
    const approved = vi.fn(async () => true);
    const result = await wholesaleBankingResponse(async () => "approved-user", approved);
    expect(approved).toHaveBeenCalledWith("approved-user");
    expect(result.status).toBe(200);
    expect(result.body.account_number).toMatch(/^\d+$/);
  });
  it("does not release banking details when approval lookup fails", async () => {
    await expect(wholesaleBankingResponse(async () => "user", async () => {
      throw new Error("Unavailable");
    })).rejects.toThrow("Unavailable");
  });
});
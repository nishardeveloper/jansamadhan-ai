import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, tokenStore } from "./client";

describe("tokenStore", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("returns null when no tokens are stored", () => {
    expect(tokenStore.getAccess()).toBeNull();
    expect(tokenStore.getRefresh()).toBeNull();
  });

  it("stores and retrieves access/refresh tokens", () => {
    tokenStore.set("access-123", "refresh-456");
    expect(tokenStore.getAccess()).toBe("access-123");
    expect(tokenStore.getRefresh()).toBe("refresh-456");
  });

  it("clears both tokens", () => {
    tokenStore.set("access-123", "refresh-456");
    tokenStore.clear();
    expect(tokenStore.getAccess()).toBeNull();
    expect(tokenStore.getRefresh()).toBeNull();
  });
});

describe("ApiError", () => {
  it("carries status and detail, and uses detail as the message when it's a string", () => {
    const err = new ApiError(404, "Grievance not found");
    expect(err.status).toBe(404);
    expect(err.detail).toBe("Grievance not found");
    expect(err.message).toBe("Grievance not found");
  });

  it("falls back to a generic message when detail is not a string", () => {
    const err = new ApiError(422, [{ loc: ["body", "title"], msg: "too short" }]);
    expect(err.status).toBe(422);
    expect(err.message).toBe("Request failed");
  });
});

describe("api.request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("attaches the Authorization header when an access token is stored", async () => {
    tokenStore.set("my-access-token", "my-refresh-token");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { api } = await import("./client");
    await api.request("/api/auth/me");

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer my-access-token");
  });

  it("throws ApiError with the response detail on a non-OK response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false, status: 403, statusText: "Forbidden",
      json: async () => ({ detail: "Admin privileges required" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { api } = await import("./client");
    await expect(api.request("/api/admin/grievances", { auth: false })).rejects.toMatchObject({
      status: 403,
      detail: "Admin privileges required",
    });
  });
});

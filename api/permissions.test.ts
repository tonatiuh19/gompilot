import { describe, expect, it } from "vitest";
import { PLATFORM_PERMS as API_PLATFORM, TENANT_PERMS as API_TENANT, CREDIT_COSTS as API_COSTS } from "./index";
import { CREDIT_COSTS, PLATFORM_PERMS, TENANT_PERMS } from "../shared/api";

describe("permission matrix mirror", () => {
  it("api/index.ts inline copy matches shared/api.ts", () => {
    expect(API_PLATFORM).toEqual(PLATFORM_PERMS);
    expect(API_TENANT).toEqual(TENANT_PERMS);
    expect(API_COSTS).toEqual(CREDIT_COSTS);
  });
});

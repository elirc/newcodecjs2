import { describe, expect, it } from "vitest";
import { findOrgByWidgetKey, signContactToken, verifyContactToken } from "./widgetAuth";
import { org } from "../data/seed";

describe("widget auth", () => {
  it("finds organizations by public widget key", () => {
    expect(findOrgByWidgetKey([org], org.widgetApiKey)?.id).toBe(org.id);
  });

  it("signs and verifies contact tokens", () => {
    const token = signContactToken({ orgId: org.id, contactId: "con_1", exp: 2000000000 }, "secret");

    expect(verifyContactToken(token, "secret", 1999999999).contactId).toBe("con_1");
  });
});


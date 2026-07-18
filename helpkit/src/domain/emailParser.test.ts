import { describe, expect, it } from "vitest";
import { normalizeInboundEmail } from "./emailParser";

describe("email parser", () => {
  it("strips quoted replies and script tags", () => {
    const parsed = normalizeInboundEmail({
      fromEmail: "sam@example.com",
      subject: "Help",
      text: "new reply\n> old reply",
      html: "<p>new reply</p><script>alert('x')</script>"
    });

    expect(parsed.text).toBe("new reply");
    expect(parsed.html).not.toContain("<script");
  });
});


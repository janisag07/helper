import { beforeEach, describe, expect, it, vi } from "vitest";
import { postGoogleChatCard, postGoogleChatMessage } from "@/lib/googleChat/client";

vi.mock("@/lib/shared/sentry", () => ({
  captureExceptionAndLog: vi.fn(),
}));

describe("Google Chat client", () => {
  const webhookUrl = "https://chat.googleapis.com/v1/spaces/test/messages?key=test&token=test";

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  describe("postGoogleChatMessage", () => {
    it("sends a text message to the webhook URL", async () => {
      vi.mocked(global.fetch).mockResolvedValue(new Response("{}", { status: 200 }));

      await postGoogleChatMessage(webhookUrl, "Hello from Helper");

      expect(global.fetch).toHaveBeenCalledWith(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify({ text: "Hello from Helper" }),
      });
    });

    it("handles webhook failure gracefully", async () => {
      const { captureExceptionAndLog } = await import("@/lib/shared/sentry");
      vi.mocked(global.fetch).mockResolvedValue(new Response("Forbidden", { status: 403 }));

      await postGoogleChatMessage(webhookUrl, "test");

      expect(captureExceptionAndLog).toHaveBeenCalled();
    });

    it("handles network errors gracefully", async () => {
      const { captureExceptionAndLog } = await import("@/lib/shared/sentry");
      vi.mocked(global.fetch).mockRejectedValue(new Error("Network error"));

      await postGoogleChatMessage(webhookUrl, "test");

      expect(captureExceptionAndLog).toHaveBeenCalled();
    });
  });

  describe("postGoogleChatCard", () => {
    it("sends a card message to the webhook URL", async () => {
      vi.mocked(global.fetch).mockResolvedValue(new Response("{}", { status: 200 }));

      await postGoogleChatCard(webhookUrl, {
        title: "Daily Summary",
        subtitle: "Helper Report",
        sections: [
          {
            header: "Stats",
            widgets: [{ textParagraph: { text: "Open tickets: 5" } }],
          },
        ],
      });

      expect(global.fetch).toHaveBeenCalledWith(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: expect.stringContaining('"title":"Daily Summary"'),
      });

      const body = JSON.parse(vi.mocked(global.fetch).mock.calls[0]![1]!.body as string);
      expect(body.cardsV2).toHaveLength(1);
      expect(body.cardsV2[0].card.header.title).toBe("Daily Summary");
      expect(body.cardsV2[0].card.header.subtitle).toBe("Helper Report");
      expect(body.cardsV2[0].card.sections[0].header).toBe("Stats");
    });

    it("sends card without subtitle when not provided", async () => {
      vi.mocked(global.fetch).mockResolvedValue(new Response("{}", { status: 200 }));

      await postGoogleChatCard(webhookUrl, {
        title: "Alert",
        sections: [{ widgets: [{ textParagraph: { text: "test" } }] }],
      });

      const body = JSON.parse(vi.mocked(global.fetch).mock.calls[0]![1]!.body as string);
      expect(body.cardsV2[0].card.header.subtitle).toBeUndefined();
    });

    it("handles errors gracefully", async () => {
      const { captureExceptionAndLog } = await import("@/lib/shared/sentry");
      vi.mocked(global.fetch).mockResolvedValue(new Response("error", { status: 500 }));

      await postGoogleChatCard(webhookUrl, {
        title: "Test",
        sections: [{ widgets: [{ textParagraph: { text: "test" } }] }],
      });

      expect(captureExceptionAndLog).toHaveBeenCalled();
    });
  });
});

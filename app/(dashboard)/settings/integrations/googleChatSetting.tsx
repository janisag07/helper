import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RouterOutputs } from "@/trpc";
import { api } from "@/trpc/react";
import SectionWrapper from "../sectionWrapper";

const GOOGLE_CHAT_WEBHOOK_URL_PATTERN = /^https:\/\/chat\.googleapis\.com\/v1\/spaces\/.+$/;

const GoogleChatSetting = ({ mailbox }: { mailbox: RouterOutputs["mailbox"]["get"] }) => {
  const [webhookUrl, setWebhookUrl] = useState(mailbox.googleChatWebhookUrl ?? "");
  const utils = api.useUtils();
  const { mutate: update, isPending } = api.mailbox.update.useMutation({
    onSuccess: () => {
      utils.mailbox.get.invalidate();
      toast.success("Google Chat webhook updated");
    },
    onError: (error) => {
      toast.error("Error updating Google Chat settings", { description: error.message });
    },
  });

  const handleSave = () => {
    const trimmedUrl = webhookUrl.trim();

    if (trimmedUrl && !GOOGLE_CHAT_WEBHOOK_URL_PATTERN.test(trimmedUrl)) {
      toast.error("Invalid webhook URL", {
        description: "Please enter a valid Google Chat webhook URL starting with https://chat.googleapis.com/v1/spaces/",
      });
      return;
    }

    update({ googleChatWebhookUrl: trimmedUrl || null });
  };

  const handleDisconnect = () => {
    setWebhookUrl("");
    update({ googleChatWebhookUrl: null });
  };

  const isConnected = !!mailbox.googleChatWebhookUrl;

  return (
    <SectionWrapper
      title="Google Chat Integration"
      description="Send daily reports, weekly summaries, and notifications to a Google Chat space via webhooks."
    >
      <div className="grid gap-3">
        <Label htmlFor="google-chat-webhook-url">Webhook URL</Label>
        <Input
          id="google-chat-webhook-url"
          type="url"
          placeholder="https://chat.googleapis.com/v1/spaces/..."
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
        />
        <p className="text-sm text-muted-foreground">
          Create a webhook in your Google Chat space via{" "}
          <a
            href="https://developers.google.com/workspace/chat/quickstart/webhooks"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Google&apos;s documentation
          </a>
          , then paste the URL here.
        </p>
        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={isPending}>
            {isConnected ? "Update" : "Connect"}
          </Button>
          {isConnected && (
            <Button variant="destructive_outlined" onClick={handleDisconnect} disabled={isPending}>
              Disconnect
            </Button>
          )}
        </div>
      </div>
    </SectionWrapper>
  );
};

export default GoogleChatSetting;

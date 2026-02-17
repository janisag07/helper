import { captureExceptionAndLog } from "@/lib/shared/sentry";

/**
 * Posts a text message to a Google Chat space via an incoming webhook.
 *
 * @see https://developers.google.com/workspace/chat/quickstart/webhooks
 */
export const postGoogleChatMessage = async (webhookUrl: string, text: string): Promise<void> => {
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      throw new Error(`Google Chat webhook failed with status ${response.status}: ${await response.text()}`);
    }
  } catch (error) {
    captureExceptionAndLog(error);
  }
};

/**
 * Posts a card message to a Google Chat space via an incoming webhook.
 * Cards provide richer formatting than plain text messages.
 *
 * @see https://developers.google.com/workspace/chat/format-messages#card-messages
 */
export const postGoogleChatCard = async (
  webhookUrl: string,
  {
    title,
    subtitle,
    sections,
  }: {
    title: string;
    subtitle?: string;
    sections: GoogleChatCardSection[];
  },
): Promise<void> => {
  const card = {
    cardsV2: [
      {
        cardId: "helperCard",
        card: {
          header: {
            title,
            ...(subtitle ? { subtitle } : {}),
          },
          sections: sections.map((section) => ({
            ...(section.header ? { header: section.header } : {}),
            widgets: section.widgets,
          })),
        },
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify(card),
    });

    if (!response.ok) {
      throw new Error(`Google Chat card webhook failed with status ${response.status}: ${await response.text()}`);
    }
  } catch (error) {
    captureExceptionAndLog(error);
  }
};

export type GoogleChatCardSection = {
  header?: string;
  widgets: GoogleChatWidget[];
};

export type GoogleChatWidget =
  | { textParagraph: { text: string } }
  | {
      decoratedText: {
        topLabel?: string;
        text: string;
        bottomLabel?: string;
        button?: { text: string; onClick: { openLink: { url: string } } };
      };
    }
  | { buttonList: { buttons: { text: string; onClick: { openLink: { url: string } } }[] } };

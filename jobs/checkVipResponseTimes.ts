import { KnownBlock } from "@slack/web-api";
import { and, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";
import { getBaseUrl } from "@/components/constants";
import { db } from "@/db/client";
import { conversations, mailboxes, platformCustomers } from "@/db/schema";
import { formatDuration } from "@/jobs/checkAssignedTicketResponseTimes";
import { postGoogleChatMessage } from "@/lib/googleChat/client";
import { postSlackMessage } from "@/lib/slack/client";

export const checkVipResponseTimes = async () => {
  const mailboxesList = await db.query.mailboxes.findMany({
    where: and(
      isNotNull(mailboxes.vipThreshold),
      isNotNull(mailboxes.vipExpectedResponseHours),
      isNotNull(mailboxes.vipChannelId),
      or(isNotNull(mailboxes.slackBotToken), isNotNull(mailboxes.googleChatWebhookUrl)),
    ),
  });

  if (!mailboxesList.length) return;

  for (const mailbox of mailboxesList) {
    const hasSlack = !!mailbox.slackBotToken;
    const hasGoogleChat = !!mailbox.googleChatWebhookUrl;

    const overdueVipConversations = await db
      .select({
        name: platformCustomers.name,
        subject: conversations.subject,
        slug: conversations.slug,
        lastUserEmailCreatedAt: conversations.lastUserEmailCreatedAt,
      })
      .from(conversations)
      .innerJoin(platformCustomers, eq(conversations.emailFrom, platformCustomers.email))
      .where(
        and(
          isNull(conversations.assignedToId),
          isNull(conversations.mergedIntoId),
          eq(conversations.status, "open"),
          gt(
            sql`EXTRACT(EPOCH FROM (NOW() - ${conversations.lastUserEmailCreatedAt})) / 3600`,
            mailbox.vipExpectedResponseHours!,
          ),
          gt(sql`CAST(${platformCustomers.value} AS INTEGER)`, (mailbox.vipThreshold ?? 0) * 100),
        ),
      )
      .orderBy(desc(conversations.lastUserEmailCreatedAt));

    if (!overdueVipConversations.length) continue;

    const alertText = `🚨 *${overdueVipConversations.length} ${overdueVipConversations.length === 1 ? "VIP" : "VIPs"} ${overdueVipConversations.length === 1 ? "has" : "have"} been waiting over ${
      mailbox.vipExpectedResponseHours ?? 0
    } ${mailbox.vipExpectedResponseHours === 1 ? "hour" : "hours"}*`;

    const conversationLines = overdueVipConversations.slice(0, 10).map(
      (conversation) =>
        `• <${getBaseUrl()}/conversations?id=${conversation.slug}|${conversation.subject?.replace(/\|<>/g, "") ?? "No subject"}> (${conversation.name}, ${formatDuration(conversation.lastUserEmailCreatedAt!)} since last reply)`,
    );

    const overflowLine =
      overdueVipConversations.length > 10 ? [`(and ${overdueVipConversations.length - 10} more)`] : [];

    if (hasSlack) {
      const blocks: KnownBlock[] = [
        {
          type: "section" as const,
          text: {
            type: "mrkdwn",
            text: [alertText + "\n", ...conversationLines, ...overflowLine].join("\n"),
          },
        },
      ];

      await postSlackMessage(mailbox.slackBotToken!, {
        channel: mailbox.vipChannelId!,
        text: `VIP Response Time Alert for ${mailbox.name}`,
        blocks,
      });
    }

    if (hasGoogleChat) {
      const lines = [alertText, "", ...conversationLines, ...overflowLine];
      await postGoogleChatMessage(mailbox.googleChatWebhookUrl!, lines.join("\n"));
    }
  }

  return { success: true };
};

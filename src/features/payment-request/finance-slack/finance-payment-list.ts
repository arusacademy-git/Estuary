import { createHmac, timingSafeEqual } from "node:crypto";

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type FinancePaymentListItem = {
  key: string;
  type: "PV" | "PC" | "INV" | "TA" | "CA" | "CL";
  reference: string;
  requester: string;
  projectName: string;
  purpose: string;
  amount: number;
};

export type FinancePaymentList = {
  batchId: string;
  generatedAt: string;
  preparedBy: string;
  directorSlackUserId?: string;
  items: FinancePaymentListItem[];
};

const TYPE_LABELS: Record<FinancePaymentListItem["type"], string> = {
  INV: "Invoice Payment",
  PV: "Payment Voucher",
  CA: "Cash Advance",
  PC: "Petty Cash",
  TA: "Travel Allowance",
  CL: "Claims",
};

const money = (value: number) =>
  new Intl.NumberFormat("en-MY", {
    currency: "MYR",
    style: "currency",
  }).format(value);

const printable = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "?");
const fit = (value: string, length: number) => {
  const safe = printable(value);
  return safe.length <= length ? safe : `${safe.slice(0, length - 3)}...`;
};

export async function buildFinancePaymentListPdf(list: FinancePaymentList) {
  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 842;
  const pageHeight = 595;
  const margin = 38;
  const rowHeight = 19;
  let page = document.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const text = (value: string, x: number, size = 8, font = regular) =>
    page.drawText(printable(value), {
      color: rgb(0.04, 0.14, 0.28),
      font,
      size,
      x,
      y,
    });
  const line = () =>
    page.drawLine({
      color: rgb(0.74, 0.82, 0.91),
      end: { x: pageWidth - margin, y },
      start: { x: margin, y },
      thickness: 0.7,
    });
  const newPage = () => {
    page = document.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };
  const requireSpace = (height: number) => {
    if (y - height < margin) newPage();
  };

  text("Payment list for bank approval", margin, 18, bold);
  y -= 22;
  text(`List no. ${list.batchId}`, margin, 8, bold);
  text(
    `Generated ${new Intl.DateTimeFormat("en-MY", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kuala_Lumpur",
    }).format(new Date(list.generatedAt))}`,
    585,
    8,
  );
  y -= 15;
  text(`Prepared by ${list.preparedBy}`, margin, 8);
  y -= 18;
  line();
  y -= 22;
  text(`Payments: ${list.items.length}`, margin, 10, bold);
  text(
    `Total: ${money(list.items.reduce((sum, item) => sum + item.amount, 0))}`,
    260,
    10,
    bold,
  );
  text(
    `Types: ${[...new Set(list.items.map((item) => item.type))].join(" · ")}`,
    520,
    10,
    bold,
  );
  y -= 30;

  for (const type of Object.keys(
    TYPE_LABELS,
  ) as FinancePaymentListItem["type"][]) {
    const items = list.items.filter((item) => item.type === type);
    if (items.length === 0) continue;
    requireSpace(rowHeight * 3);
    page.drawRectangle({
      color: rgb(0.93, 0.96, 0.99),
      height: rowHeight,
      width: pageWidth - margin * 2,
      x: margin,
      y: y - 5,
    });
    text(`${TYPE_LABELS[type]} (${items.length})`, margin + 8, 9, bold);
    y -= rowHeight;
    text("REFERENCE", margin + 8, 7, bold);
    text("REQUESTER", 150, 7, bold);
    text("PROJECT", 270, 7, bold);
    text("PURPOSE", 395, 7, bold);
    text("AMOUNT", 735, 7, bold);
    y -= rowHeight;
    for (const item of items) {
      requireSpace(rowHeight + 4);
      text(fit(item.reference, 18), margin + 8, 7.5, bold);
      text(fit(item.requester, 22), 150, 7.5);
      text(fit(item.projectName || "—", 21), 270, 7.5);
      text(fit(item.purpose || "—", 50), 395, 7.5);
      text(money(item.amount), 710, 7.5, bold);
      y -= rowHeight;
      line();
      y -= 3;
    }
    text(
      `Subtotal ${money(items.reduce((sum, item) => sum + item.amount, 0))}`,
      650,
      8,
      bold,
    );
    y -= 25;
  }

  requireSpace(45);
  line();
  y -= 22;
  text(`Grand total · ${list.items.length} payments`, margin, 11, bold);
  text(
    money(list.items.reduce((sum, item) => sum + item.amount, 0)),
    700,
    11,
    bold,
  );
  y -= 28;
  text(
    "Director decision is recorded through the Slack action buttons.",
    margin,
    8,
  );

  document.setTitle(`Payment list ${list.batchId}`);
  document.setCreator("Estuary");
  document.setSubject("Finance payment list for bank approval");
  return document.save();
}

type SlackResult = {
  mode: "mock" | "live";
  batchId: string;
  itemCount: number;
};

export class FinanceSlackDeliveryError extends Error {
  constructor(message: string, readonly uncertain: boolean) { super(message); }
}

export function buildFinancePaymentListMessage(list: FinancePaymentList) {
  if (!list.items.length || list.items.length > 500)
    throw new Error("Choose between 1 and 500 payments.");
  const escapeSlack = (value: string) =>
    value.replace(
      /[&<>]/g,
      (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character]!,
    );
  for (const item of list.items) {
    if (
      !item.reference.trim() ||
      !Number.isFinite(item.amount) ||
      item.amount < 0
    )
      throw new Error("Check every payment reference and amount.");
  }
  const total =
    list.items.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) /
    100;
  const title = `${list.items.length} payments in M2U to approve · ${money(total)}`;
  const chunks: string[] = [];
  for (const type of [...new Set(list.items.map((item) => item.type))]) {
    const heading = `*${type}*`;
    let chunk = heading;
    for (const item of list.items.filter((item) => item.type === type)) {
      const line = `• ${escapeSlack(item.reference.replace(/[\r\n]/g, " "))} · ${money(item.amount)}`;
      if (heading.length + line.length + 1 > 2800)
        throw new Error("A payment reference is too long for Slack.");
      if (chunk.length + line.length + 1 > 2800) {
        chunks.push(chunk);
        chunk = heading;
      }
      chunk += `\n${line}`;
    }
    chunks.push(chunk);
  }
  const fallback = chunks
    .map((chunk) => chunk.replace(/^\*([A-Z]+)\*/, "$1"))
    .join("\n\n");
  if (chunks.length > (list.directorSlackUserId ? 47 : 48) ||
      title.length + fallback.length + (list.directorSlackUserId ? list.directorSlackUserId.length + 100 : 0) > 39000)
    throw new Error(
      "This payment list is too long for one Slack message. Send a smaller group.",
    );
  if (list.directorSlackUserId && !/^[UW][A-Z0-9]+$/.test(list.directorSlackUserId))
    throw new Error("The assigned Director has an invalid Slack member ID.");
  const mention = list.directorSlackUserId ? `<@${list.directorSlackUserId}> please review the payments waiting for your bank approval.` : "";
  const actionValue = JSON.stringify({ batchId: list.batchId });
  return {
    text: `${mention ? mention + "\n" : ""}${title}\n${fallback}`,
    blocks: [
      ...(mention ? [{ type: "section", text: { type: "mrkdwn", text: mention, verbatim: false } }] : []),
      {
        type: "section",
        text: { type: "plain_text", text: title, emoji: false },
      },
      ...chunks.map((text) => ({
        type: "section",
        text: { type: "mrkdwn", text, verbatim: true },
      })),
      {
        type: "actions",
        elements: [
          {
            action_id: "finance_approved_in_bank",
            style: "primary",
            text: { text: "Approved in bank", type: "plain_text" },
            type: "button",
            value: actionValue,
          },
          {
            action_id: "finance_return_to_finance",
            style: "danger",
            text: { text: "Return to Finance", type: "plain_text" },
            type: "button",
            value: actionValue,
          },
        ],
      },
    ],
  };
}

const slackCall = async <T>(
  method: string,
  token: string,
  body: URLSearchParams,
  timeoutMs = 10000,
) => {
  let response: Response;
  let result: T & { error?: string; ok: boolean };
  try {
    response = await fetch(`https://slack.com/api/${method}`, {
      body, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/x-www-form-urlencoded" },
      method: "POST", signal: AbortSignal.timeout(timeoutMs),
    });
    result = await response.json() as T & { error?: string; ok: boolean };
  } catch {
    throw new FinanceSlackDeliveryError(`Slack ${method} delivery could not be confirmed. Check Slack before retrying.`, true);
  }
  if (!result || typeof result.ok !== "boolean")
    throw new FinanceSlackDeliveryError(`Slack ${method} returned an unconfirmed delivery result. Check Slack before retrying.`, true);
  if (!result.ok) throw new FinanceSlackDeliveryError(result.error || `Slack ${method} failed.`, false);
  return result;
};

/** Bank-list testing only; request notifications retain the existing Slack app. */
export function financeBankSlackConfiguration() {
  const development = process.env.ESTUARY_BANK_SLACK_DEV === "true";
  const configuration = development
    ? {
        token: process.env.SLACK_DEV_BOT_TOKEN?.trim(),
        signingSecret: process.env.SLACK_DEV_SIGNING_SECRET?.trim(),
        channel: process.env.SLACK_DEV_FINANCE_APPROVAL_CHANNEL_ID?.trim(),
      }
    : {
        token: process.env.SLACK_BOT_TOKEN?.trim(),
        signingSecret: process.env.SLACK_SIGNING_SECRET?.trim(),
        channel: process.env.SLACK_FINANCE_APPROVAL_CHANNEL_ID?.trim(),
      };
  if (
    development &&
    (!configuration.token || !configuration.signingSecret || !configuration.channel)
  ) {
    throw new Error(
      "Bank Slack development mode requires SLACK_DEV_BOT_TOKEN, SLACK_DEV_SIGNING_SECRET and SLACK_DEV_FINANCE_APPROVAL_CHANNEL_ID. Existing Slack credentials will not be used.",
    );
  }
  return configuration;
}

export async function sendFinancePaymentListToSlack(
  list: FinancePaymentList,
): Promise<SlackResult> {
  const mode = process.env.ESTUARY_SLACK_MODE === "mock" ? "mock" : "live";
  let message: ReturnType<typeof buildFinancePaymentListMessage>;
  try { message = buildFinancePaymentListMessage(list); }
  catch (error) { throw new FinanceSlackDeliveryError(error instanceof Error ? error.message : "Invalid Slack payment list.", false); }
  const result: SlackResult = {
    batchId: list.batchId,
    itemCount: list.items.length,
    mode,
  };
  if (mode === "mock") return result;
  const { token, channel } = financeBankSlackConfiguration();
  if (!token || !channel)
    throw new FinanceSlackDeliveryError("Slack live mode requires a bot token and approval channel ID.", false);
  await slackCall(
    "chat.postMessage",
    token,
    new URLSearchParams({
      channel,
      text: message.text,
      blocks: JSON.stringify(message.blocks),
      unfurl_links: "false",
      unfurl_media: "false",
      mrkdwn: "false",
    }),
  );
  return result;
}

export async function openFinanceReturnModal(
  triggerId: string,
  batchId: string,
) {
  const { token } = financeBankSlackConfiguration();
  if (!token) throw new Error("Slack bot token is not configured.");
  await slackCall(
    "views.open",
    token,
    new URLSearchParams({
      trigger_id: triggerId,
      view: JSON.stringify({
        type: "modal",
        callback_id: "finance_return_payment_list",
        private_metadata: batchId,
        title: { type: "plain_text", text: "Return to Finance" },
        submit: { type: "plain_text", text: "Return batch" },
        close: { type: "plain_text", text: "Cancel" },
        blocks: [
          {
            type: "input",
            block_id: "return_reason",
            label: { type: "plain_text", text: "Reason for return" },
            element: {
              type: "plain_text_input",
              action_id: "reason",
              multiline: true,
              min_length: 5,
            },
          },
        ],
      }),
    }),
    1800,
  );
}

export async function reportFinanceSlackDecision(
  message: string,
  slackUserId: string,
  responseUrl?: string,
) {
  if (responseUrl) {
    const response = await fetch(responseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ response_type: "ephemeral", text: message }),
    });
    if (!response.ok) throw new Error("Slack decision reply failed.");
    return;
  }
  const { token, channel } = financeBankSlackConfiguration();
  if (!token || !channel)
    throw new Error("Slack approval channel is not configured.");
  await slackCall(
    "chat.postMessage",
    token,
    new URLSearchParams({
      channel,
      text: `<@${slackUserId}> ${message}`,
    }),
  );
}

export function verifySlackSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
) {
  let secret: string | undefined;
  try {
    secret = financeBankSlackConfiguration().signingSecret;
  } catch {
    return false;
  }
  if (!secret || !timestamp || !signature || !/^\d+$/.test(timestamp))
    return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 60 * 5) return false;
  const expected = `v0=${createHmac("sha256", secret)
    .update(`v0:${timestamp}:${rawBody}`)
    .digest("hex")}`;
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(signature);
  return (
    expectedBuffer.length === actualBuffer.length &&
    timingSafeEqual(expectedBuffer, actualBuffer)
  );
}

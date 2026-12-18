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

const printable = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "?");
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
        page.drawText(printable(value), { color: rgb(0.04, 0.14, 0.28), font, size, x, y });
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
    fileName: string;
    itemCount: number;
    pdfByteSize: number;
};

const slackCall = async <T>(
    method: string,
    token: string,
    body: URLSearchParams,
) => {
    const response = await fetch(`https://slack.com/api/${method}`, {
        body,
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method: "POST",
    });
    const result = (await response.json()) as T & { error?: string; ok: boolean };
    if (!result.ok) throw new Error(result.error || `Slack ${method} failed.`);
    return result;
};

export async function sendFinancePaymentListToSlack(
    list: FinancePaymentList,
): Promise<SlackResult> {
    const mode = process.env.ESTUARY_SLACK_MODE === "mock" ? "mock" : "live";
    const fileName = `Payment-list-${list.batchId}.pdf`;
    const pdf = await buildFinancePaymentListPdf(list);
    if (mode === "mock") {
        return {
            batchId: list.batchId,
            fileName,
            itemCount: list.items.length,
            mode,
            pdfByteSize: pdf.byteLength,
        };
    }

    const token = process.env.SLACK_BOT_TOKEN;
    const channel = process.env.SLACK_FINANCE_APPROVAL_CHANNEL_ID;
    if (!token || !channel) {
        throw new Error(
            "Slack live mode requires a bot token and approval channel ID.",
        );
    }

    const upload = await slackCall<{ upload_url: string; file_id: string }>(
        "files.getUploadURLExternal",
        token,
        new URLSearchParams({ filename: fileName, length: String(pdf.byteLength) }),
    );
    const pdfBody = Uint8Array.from(pdf).buffer;
    const uploadResponse = await fetch(upload.upload_url, {
        body: pdfBody,
        headers: { "Content-Type": "application/pdf" },
        method: "POST",
    });
    if (!uploadResponse.ok) throw new Error("Slack PDF upload failed.");
    await slackCall(
        "files.completeUploadExternal",
        token,
        new URLSearchParams({
            channel_id: channel,
            files: JSON.stringify([{ id: upload.file_id, title: fileName }]),
            initial_comment: `Payment list ${list.batchId} is ready for bank approval.`,
        }),
    );

    const actionValue = JSON.stringify({ batchId: list.batchId });
    await slackCall(
        "chat.postMessage",
        token,
        new URLSearchParams({
            blocks: JSON.stringify([
                {
                    text: {
                        text: `*${list.items.length} payments in M2U to approve · ${money(
                            list.items.reduce((sum, item) => sum + item.amount, 0),
                        )}*`,
                        type: "mrkdwn",
                    },
                    type: "section",
                },
                {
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
                    type: "actions",
                },
            ]),
            channel,
            text: `Payment list ${list.batchId} is ready for bank approval.`,
        }),
    );
    return {
        batchId: list.batchId,
        fileName,
        itemCount: list.items.length,
        mode,
        pdfByteSize: pdf.byteLength,
    };
}

export async function openFinanceReturnModal(triggerId: string, batchId: string) {
    const token = process.env.SLACK_BOT_TOKEN;
    if (!token) throw new Error("Slack bot token is not configured.");
    await slackCall("views.open", token, new URLSearchParams({
        trigger_id: triggerId,
        view: JSON.stringify({
            type: "modal",
            callback_id: "finance_return_payment_list",
            private_metadata: batchId,
            title: { type: "plain_text", text: "Return to Finance" },
            submit: { type: "plain_text", text: "Return batch" },
            close: { type: "plain_text", text: "Cancel" },
            blocks: [{ type: "input", block_id: "return_reason", label: { type: "plain_text", text: "Reason for return" }, element: { type: "plain_text_input", action_id: "reason", multiline: true, min_length: 5 } }],
        }),
    }));
}

export async function reportFinanceSlackDecision(message: string, slackUserId: string, responseUrl?: string) {
    if (responseUrl) {
        const response = await fetch(responseUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ response_type: "ephemeral", text: message }),
        });
        if (!response.ok) throw new Error("Slack decision reply failed.");
        return;
    }
    const token = process.env.SLACK_BOT_TOKEN;
    const channel = process.env.SLACK_FINANCE_APPROVAL_CHANNEL_ID;
    if (!token || !channel) throw new Error("Slack approval channel is not configured.");
    await slackCall("chat.postMessage", token, new URLSearchParams({
        channel,
        text: `<@${slackUserId}> ${message}`,
    }));
}

export function verifySlackSignature(
    rawBody: string,
    timestamp: string | null,
    signature: string | null,
) {
    const secret = process.env.SLACK_SIGNING_SECRET;
    if (!secret || !timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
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

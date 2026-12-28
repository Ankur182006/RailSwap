
import { google } from "googleapis";

// =====================================================
// EMAIL CONTENT
// =====================================================

const getEmailContent = (otp, purpose) => {
    const subject =
        purpose === "login"
            ? "Your RailSwap login code"
            : purpose === "password_reset"
                ? "Reset your RailSwap password"
                : "Verify your RailSwap account";

    const heading =
        purpose === "password_reset"
            ? "Password reset"
            : "RailSwap verification";

    const html = `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#18324b">
            <h2>${heading}</h2>
            <p>Your one-time verification code is:</p>
            <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px;background:#f2f6fa;border-radius:8px;text-align:center">
                ${otp}
            </div>
            <p>This code expires in 5 minutes. Do not share it with anyone.</p>
            <p>RailSwap Support</p>
        </div>
    `;

    const text =
        `Your RailSwap OTP is ${otp}. ` +
        "It expires in 5 minutes. Do not share it with anyone.";

    return { subject, html, text };
};

// =====================================================
// EMAIL MASKING FOR SAFE LOGGING
// =====================================================

const maskEmail = (email) => {
    const [name, domain] = String(email || "").split("@");

    if (!name || !domain) return "invalid-email";

    return `${name.slice(0, 2)}***@${domain}`;
};

// =====================================================
// GMAIL API AUTHENTICATION
// =====================================================

const getGmailClient = () => {
    const {
        GMAIL_USER,
        GMAIL_CLIENT_ID,
        GMAIL_CLIENT_SECRET,
        GMAIL_REFRESH_TOKEN,
    } = process.env;

    if (
        !GMAIL_USER ||
        !GMAIL_CLIENT_ID ||
        !GMAIL_CLIENT_SECRET ||
        !GMAIL_REFRESH_TOKEN
    ) {
        throw new Error(
            "Gmail API configuration missing. Check GMAIL_USER, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_REFRESH_TOKEN."
        );
    }

    const oauth2Client = new google.auth.OAuth2(
        GMAIL_CLIENT_ID,
        GMAIL_CLIENT_SECRET,
        process.env.GMAIL_REDIRECT_URI || "http://localhost"
    );

    oauth2Client.setCredentials({
        refresh_token: GMAIL_REFRESH_TOKEN,
    });

    return google.gmail({
        version: "v1",
        auth: oauth2Client,
    });
};

// =====================================================
// SEND EMAIL THROUGH GMAIL API
// =====================================================

const sendEmail = async (recipient, otp, purpose) => {
    const email = String(recipient || "")
        .trim()
        .toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("A valid recipient email address is required.");
    }

    const sender = String(process.env.GMAIL_USER || "")
        .trim()
        .toLowerCase();

    if (!sender) {
        throw new Error("GMAIL_USER is not configured.");
    }

    console.info("[RailSwap] OTP delivery started:", {
        recipient: maskEmail(email),
        sender: maskEmail(sender),
        purpose,
    });

    try {
        const gmail = getGmailClient();

        // Check actual authenticated Gmail account.
        const profile = await gmail.users.getProfile({
            userId: "me",
        });

        const authenticatedEmail = String(
            profile.data.emailAddress || ""
        ).toLowerCase();

        console.info("[RailSwap] Gmail authenticated account:", {
            account: maskEmail(authenticatedEmail),
            configuredSender: maskEmail(sender),
            accountMatches:
                authenticatedEmail === sender,
        });

        if (authenticatedEmail && authenticatedEmail !== sender) {
            console.warn(
                "[RailSwap] WARNING: GMAIL_USER does not match the authenticated Gmail account. Check Gmail Send As configuration."
            );
        }

        const { subject, html, text } =
            getEmailContent(otp, purpose);

        const boundary =
            `railswap_${Date.now()}_${Math.random()
                .toString(16)
                .slice(2)}`;

        const mimeMessage = [
            `From: RailSwap <${sender}>`,
            `To: ${email}`,
            `Subject: ${subject}`,
            "MIME-Version: 1.0",
            `Content-Type: multipart/alternative; boundary="${boundary}"`,
            "",
            `--${boundary}`,
            'Content-Type: text/plain; charset="UTF-8"',
            "Content-Transfer-Encoding: 8bit",
            "",
            text,
            "",
            `--${boundary}`,
            'Content-Type: text/html; charset="UTF-8"',
            "Content-Transfer-Encoding: 8bit",
            "",
            html,
            "",
            `--${boundary}--`,
        ].join("\r\n");

        const raw = Buffer.from(mimeMessage, "utf8")
            .toString("base64url");

        // Send email.
        const response = await gmail.users.messages.send({
            userId: "me",
            requestBody: { raw },
        });

        const messageId = response.data.id;

        console.info("[RailSwap] Gmail API accepted message:", {
            messageId,
            threadId: response.data.threadId,
            recipient: maskEmail(email),
            purpose,
        });

        // Fetch sent-message metadata for verification.
        const sentMessage = await gmail.users.messages.get({
            userId: "me",
            id: messageId,
            format: "metadata",
            metadataHeaders: [
                "To",
                "From",
                "Subject",
            ],
        });

        const headers = sentMessage.data.payload?.headers || [];

        const getHeader = (name) =>
            headers.find(
                (header) =>
                    header.name?.toLowerCase() === name.toLowerCase()
            )?.value || "";

        console.info("[RailSwap] Gmail sent-message metadata:", {
            messageId,
            to: maskEmail(getHeader("To")),
            from: maskEmail(getHeader("From")),
            subject: getHeader("Subject"),
            labels: sentMessage.data.labelIds || [],
        });

        return {
            provider: "gmail-api",
            messageId,
            threadId: response.data.threadId,
        };

    } catch (error) {
        console.error("[RailSwap] Gmail API delivery error:", {
            recipient: maskEmail(email),
            purpose,
            status: error.response?.status,
            details:
                error.response?.data?.error?.message ||
                error.response?.data ||
                error.message,
        });

        throw new Error(
            `Gmail API email delivery failed: ${error.response?.data?.error?.message ||
            error.message
            }`
        );
    }
};

// =====================================================
// SMS DELIVERY - MSG91
// =====================================================

const sendSms = async (recipient, otp, purpose) => {
    const authKey = process.env.MSG91_AUTH_KEY;
    const templateId = process.env.MSG91_TEMPLATE_ID;
    const senderId = process.env.MSG91_SENDER_ID;

    if (!authKey || !templateId) {
        throw new Error(
            "SMS delivery is not configured. Set MSG91_AUTH_KEY and MSG91_TEMPLATE_ID."
        );
    }

    let mobile = String(recipient).replace(/\D/g, "");

    if (mobile.length === 10) {
        mobile = `91${mobile}`;
    }

    const variable =
        process.env.MSG91_OTP_VARIABLE || "VAR1";

    const payload = {
        template_id: templateId,
        recipients: [
            {
                mobiles: mobile,
                [variable]: otp,
            },
        ],
        ...(senderId ? { sender: senderId } : {}),
    };

    const response = await fetch(
        "https://control.msg91.com/api/v5/flow/",
        {
            method: "POST",
            headers: {
                authkey: authKey,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        }
    );

    if (!response.ok) {
        const detail = await response.text();

        throw new Error(
            `SMS provider rejected the message (${response.status}): ${detail.slice(0, 250)}`
        );
    }

    const result = await response.json();

    if (result.type === "error") {
        throw new Error(
            result.message || "SMS provider error."
        );
    }

    return result;
};

// =====================================================
// COMMON OTP DELIVERY
// =====================================================

export const deliverOtp = async ({
    channel,
    recipient,
    otp,
    purpose,
}) => {
    if (!recipient || !otp) {
        throw new Error(
            "OTP recipient and code are required."
        );
    }

    if (channel === "email") {
        return sendEmail(recipient, otp, purpose);
    }

    if (channel === "mobile") {
        return sendSms(recipient, otp, purpose);
    }

    throw new Error("Unsupported OTP delivery channel.");
};

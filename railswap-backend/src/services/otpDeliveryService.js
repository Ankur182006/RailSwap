
import nodemailer from "nodemailer";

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

    return { subject, html };
};

const sendEmail = async (recipient, otp, purpose) => {
    const user = String(process.env.SMTP_USER || "").trim();
    const pass = String(process.env.SMTP_PASS || process.env.SMTP_PASSWORD || "").replace(/\s+/g, "");

    if (!user || !pass) {
        throw new Error(
            "Gmail SMTP is not configured. Add SMTP_USER and SMTP_PASS (Google App Password) to railswap-backend/.env."
        );
    }

    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(recipient))) {
        throw new Error("A valid recipient email address is required.");
    }

    const { subject, html } = getEmailContent(otp, purpose);
    const text = `Your RailSwap OTP is ${otp}. It expires in 5 minutes. Do not share it.`;

    const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user, pass },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
    });

    const result = await transporter.sendMail({
        from: `RailSwap <${user}>`,
        to: String(recipient).trim().toLowerCase(),
        subject,
        html,
        text,
    });

    console.info("[RailSwap] OTP email accepted by Gmail SMTP.");
    return { provider: "gmail", messageId: result.messageId };
};

const sendSms = async (recipient, otp, purpose) => {
    const authKey = process.env.MSG91_AUTH_KEY;
    const templateId = process.env.MSG91_TEMPLATE_ID;
    const senderId = process.env.MSG91_SENDER_ID;

    if (!authKey || !templateId) {
        if (process.env.NODE_ENV !== "production") {
            throw new Error("SMS delivery is not configured. Use email OTP or configure an SMS provider.");
        }

        throw new Error(
            "SMS delivery is not configured. Set MSG91_AUTH_KEY and MSG91_TEMPLATE_ID."
        );
    }

    let mobile = String(recipient).replace(/\D/g, "");
    if (mobile.length === 10) mobile = `91${mobile}`;

    const variable = process.env.MSG91_OTP_VARIABLE || "VAR1";

    const payload = {
        template_id: templateId,
        recipients: [{ mobiles: mobile, [variable]: otp }],
        ...(senderId ? { sender: senderId } : {}),
    };

    const response = await fetch("https://control.msg91.com/api/v5/flow/", {
        method: "POST",
        headers: {
            authkey: authKey,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const detail = await response.text();
        throw new Error(
            `SMS provider rejected the message (${response.status}): ${detail.slice(0, 250)}`
        );
    }

    const result = await response.json();

    if (result.type === "error") {
        throw new Error(result.message || "SMS provider error.");
    }

    return result;
};

export const deliverOtp = async ({ channel, recipient, otp, purpose }) => {
    if (!recipient || !otp) {
        throw new Error("OTP recipient and code are required.");
    }

    if (channel === "email") {
        return sendEmail(recipient, otp, purpose);
    }

    if (channel === "mobile") {
        return sendSms(recipient, otp, purpose);
    }

    throw new Error("Unsupported OTP delivery channel.");
};

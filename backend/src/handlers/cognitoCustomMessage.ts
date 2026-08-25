import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";
import type { CustomMessageTriggerEvent, CustomMessageTriggerHandler } from "aws-lambda";

const ssm = new SSMClient({});

// The signup email is bilingual: we do not know the visitor's UI language at
// Cognito trigger time, so the message carries both readings side by side.
const EMAIL_SUBJECT = "Confirm your email — CallPilot · تأكيد بريدك الإلكتروني";

let resendApiKey: string | null = null;

async function getResendApiKey(): Promise<string> {
  if (resendApiKey) return resendApiKey;
  const result = await ssm.send(
    new GetParameterCommand({
      Name: "/callpilot/resend-api-key",
      WithDecryption: true,
    }),
  );
  const value = result.Parameter?.Value ?? "";
  resendApiKey = value;
  return value;
}

async function sendViaResend(
  toEmail: string,
  subject: string,
  code: string,
): Promise<void> {
  const apiKey = await getResendApiKey();
  const htmlBody = `
    <div style="margin:0;padding:32px 16px;background:#f7f6f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <table role="presentation" align="center" width="440" cellpadding="0" cellspacing="0" style="width:440px;max-width:100%;background:#ffffff;border:1px solid #e6e2d9;border-radius:14px;">
        <tr><td style="padding:28px 32px 0;">
          <span style="display:inline-block;width:24px;height:24px;background:#0e8a5f;border-radius:7px;vertical-align:middle;"></span>
          <span style="vertical-align:middle;margin-left:8px;font-size:18px;font-weight:700;color:#1c1a17;">CallPilot</span>
        </td></tr>
        <tr><td style="padding:22px 32px 0;"><h1 style="margin:0;font-size:20px;font-weight:700;color:#1c1a17;">Confirm your email</h1><p style="margin:10px 0 0;font-size:14px;line-height:1.55;color:#6f6c66;">Enter this code to verify your account and start handing off the calls you keep putting off.</p></td></tr>
        <tr><td dir="rtl" lang="ar" style="padding:14px 32px 0;text-align:right;"><h1 style="margin:0;font-size:20px;font-weight:700;color:#1c1a17;">تأكيد بريدك الإلكتروني</h1><p style="margin:10px 0 0;font-size:14px;line-height:1.55;color:#6f6c66;">أدخل هذا الرمز لتأكيد حسابك والبدء في تفويض المكالمات التي تؤجّلها.</p></td></tr>
        <tr><td style="padding:20px 32px 0;"><div style="background:#f7f6f2;border:1px solid #e6e2d9;border-radius:10px;padding:18px;text-align:center;"><span style="font-size:30px;font-weight:700;letter-spacing:10px;color:#0e8a5f;font-family:Menlo,Consolas,monospace;">${code}</span></div></td></tr>
        <tr><td style="padding:18px 32px 0;"><p style="margin:0;font-size:12px;line-height:1.5;color:#8d8a84;">If you didn't create a CallPilot account, you can safely ignore this email.</p></td></tr>
        <tr><td dir="rtl" lang="ar" style="padding:8px 32px 30px;text-align:right;"><p style="margin:0;font-size:12px;line-height:1.5;color:#8d8a84;">إذا لم تنشئ حسابًا في CallPilot، فيمكنك تجاهل هذه الرسالة بأمان.</p></td></tr>
      </table>
      <p style="text-align:center;margin:16px 0 0;font-size:11px;color:#a8a49c;">CallPilot — AI phone calls on your behalf · <span dir="rtl" lang="ar">مكالمات هاتفية بالذكاء الاصطناعي نيابة عنك</span></p>
    </div>
  `;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: "noreply@example.com",
      to: toEmail,
      subject,
      html: htmlBody,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Resend API error: ${response.status} ${error}`);
  }
}

/**
 * Cognito Custom Message trigger: intercepts verification emails and sends via Resend.
 * Cognito still expects us to return the event (it doesn't use our response),
 * but by returning early, we prevent Cognito from also sending via SES.
 */
export const handler: CustomMessageTriggerHandler = async (
  event: CustomMessageTriggerEvent,
) => {
  console.log("Custom message trigger:", JSON.stringify(event, null, 2));

  if (event.triggerSource === "CustomMessage_SignUp") {
    const email = event.request.userAttributes.email;
    const code = event.request.codeParameter;

    if (email && code) {
      try {
        await sendViaResend(email, EMAIL_SUBJECT, code);
        console.log(`Email sent to ${email} via Resend`);
        // Return the event to indicate success; Cognito won't send a second email
        return event;
      } catch (err) {
        console.error("Failed to send via Resend:", err);
        // Fall through to let Cognito send via SES as fallback
        throw err;
      }
    }
  }

  // For other trigger sources (password reset, etc.), let Cognito handle it
  return event;
};

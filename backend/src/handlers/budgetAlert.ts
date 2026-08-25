import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import type { SNSEvent } from "aws-lambda";

// Adapter: AWS Budgets → the shared ops failure pipeline.
//
// AWS Budgets publishes PLAIN TEXT to SNS, but the triage Lambda behind
// `ops-alerts` (your-org/ops) does JSON.parse(record.Sns.Message)
// and reads CloudWatch-alarm fields off it. Pointing the budget straight at
// ops-alerts would therefore crash triage on every threshold crossing and the
// alert would never reach alert channel — and Budgets can only publish to a topic
// whose policy names budgets.amazonaws.com, which ops-alerts (owned by another
// stack) does not. So the budget notifies our own topic and this function
// re-publishes it in the alarm shape triage understands, landing budget
// breaches in the same alert channel + auto-bug channel as the Lambda alarms.

const sns = new SNSClient({});

const ALERTS_TOPIC_ARN = process.env.OPS_ALERTS_TOPIC_ARN ?? "";
const PROJECT = process.env.OPS_PROJECT ?? "callpilot";
const REPO = process.env.OPS_REPO ?? "your-org/callpilot";
const BUDGET_NAME = process.env.BUDGET_NAME ?? "callpilot-monthly-cost";

// The reason ends up inside a markdown table cell on the filed issue, so it has
// to stay a single line.
function oneLine(subject: string | undefined, message: string): string {
  const parts = [subject, message].map((p) => (p ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);
  return parts.join(" — ").slice(0, 900) || "AWS budget threshold crossed";
}

export async function handler(event: SNSEvent): Promise<void> {
  if (!ALERTS_TOPIC_ARN) throw new Error("OPS_ALERTS_TOPIC_ARN is not set");

  for (const record of event.Records) {
    // `fn`/`kind` are what the triage Lambda titles and dedupes on: every
    // threshold of the same budget shares a fingerprint, so 50% → 80% → 100% in
    // one month comments on one issue instead of filing three.
    const alarm = {
      AlarmName: BUDGET_NAME,
      AlarmDescription: JSON.stringify({ project: PROJECT, repo: REPO, fn: "AwsBudget", kind: "budget" }),
      NewStateValue: "ALARM",
      NewStateReason: oneLine(record.Sns.Subject, record.Sns.Message),
      StateChangeTime: record.Sns.Timestamp ?? new Date().toISOString(),
      Region: process.env.AWS_REGION ?? "us-east-1",
    };
    // Deliberately unguarded: a failure here must retry and, if it keeps
    // failing, trip this function's own ops alarm — a silently dropped budget
    // alert is the failure mode this whole path exists to prevent.
    await sns.send(
      new PublishCommand({
        TopicArn: ALERTS_TOPIC_ARN,
        Subject: (record.Sns.Subject ?? "AWS budget threshold crossed").slice(0, 100),
        Message: JSON.stringify(alarm),
      }),
    );
    console.log(`Forwarded budget notification to ops-alerts: ${alarm.NewStateReason.slice(0, 200)}`);
  }
}

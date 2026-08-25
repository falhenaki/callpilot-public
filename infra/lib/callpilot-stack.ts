import * as fs from "node:fs";
import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import { HttpJwtAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cwactions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as nodejs from "aws-cdk-lib/aws-lambda-nodejs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import * as sns from "aws-cdk-lib/aws-sns";
import * as snsSubs from "aws-cdk-lib/aws-sns-subscriptions";
import * as sqs from "aws-cdk-lib/aws-sqs";
import { Construct } from "constructs";
import { OpsMonitoring, MonitoredFn } from "./ops-monitoring";

const HANDLERS_DIR = path.join(__dirname, "../../backend/src/handlers");
const FRONTEND_DIST = path.join(__dirname, "../../frontend/dist");
const LOCK_FILE = path.join(__dirname, "../../package-lock.json");

const OPS_PROJECT = "callpilot";
const OPS_REPO = "your-org/callpilot";

// ── Cost guardrails (documented in CLAUDE.md — keep the two in sync) ──────
/** Monthly AWS cost tripwire for account 123456789012; alerts at 50/80/100%. */
const MONTHLY_BUDGET_USD = 100;
/** Physical budget name; also the AlarmName budget alerts are filed under. */
const BUDGET_NAME = "callpilot-monthly-cost";
/**
 * IntakeFn invocations in one hour that mean abuse rather than a good day.
 * /intake is public and unauthenticated and each call drives a paid Claude
 * turn; the API throttle only caps it at 10 rps (36,000/h), so this is the
 * real ceiling. Organic use is orders of magnitude below it.
 */
const INTAKE_INVOCATIONS_PER_HOUR = 500;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    // Allow `cdk synth` without secrets; deploys should set them via .env.
    console.warn(`⚠️  Missing env var ${name} — Lambdas will fail at runtime until it is set and redeployed.`);
    return "";
  }
  return value;
}

export class CallPilotStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ── DynamoDB (single table) ──────────────────────────────────────────
    const table = new dynamodb.Table(this, "Table", {
      partitionKey: { name: "PK", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "SK", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // dev/MVP — switch to RETAIN for prod
    });
    // List tasks by recency.
    table.addGlobalSecondaryIndex({
      indexName: "GSI1",
      partitionKey: { name: "GSI1PK", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "GSI1SK", type: dynamodb.AttributeType.STRING },
    });
    // Look up a call by ElevenLabs conversation id (webhook path).
    table.addGlobalSecondaryIndex({
      indexName: "GSI2",
      partitionKey: { name: "GSI2PK", type: dynamodb.AttributeType.STRING },
    });
    // Due schedules by next-run time (scheduler tick).
    table.addGlobalSecondaryIndex({
      indexName: "GSI3",
      partitionKey: { name: "GSI3PK", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "GSI3SK", type: dynamodb.AttributeType.STRING },
    });

    // ── Secrets / config (from .env; use Secrets Manager in production) ──
    const anthropicApiKey = requireEnv("ANTHROPIC_API_KEY");
    const elevenLabsApiKey = requireEnv("ELEVENLABS_API_KEY");
    const elevenLabsAgentId = requireEnv("ELEVENLABS_AGENT_ID");
    const elevenLabsPhoneNumberId = requireEnv("ELEVENLABS_PHONE_NUMBER_ID");
    // Optional: SIP-trunk number used for calls that must navigate a phone menu
    // (DTMF is silently dropped on the Twilio native integration). Unset = every
    // call goes over Twilio and menu-guarded numbers stay unreachable.
    const elevenLabsSipPhoneNumberId = process.env.ELEVENLABS_SIP_PHONE_NUMBER_ID ?? "";
    const elevenLabsWebhookSecret = requireEnv("ELEVENLABS_WEBHOOK_SECRET");
    const stripeSecretKey = requireEnv("STRIPE_SECRET_KEY");
    const stripeWebhookSecret = requireEnv("STRIPE_WEBHOOK_SECRET");
    const stripePriceStarter = requireEnv("STRIPE_PRICE_STARTER");
    const stripePricePro = requireEnv("STRIPE_PRICE_PRO");
    const stripePriceScale = requireEnv("STRIPE_PRICE_SCALE");
    const adminPromoCode = requireEnv("ADMIN_PROMO_CODE");
    const twilioAccountSid = requireEnv("TWILIO_ACCOUNT_SID");
    const twilioAuthToken = requireEnv("TWILIO_AUTH_TOKEN");

    const stripeEnv = {
      STRIPE_SECRET_KEY: stripeSecretKey,
      STRIPE_PRICE_STARTER: stripePriceStarter,
      STRIPE_PRICE_PRO: stripePricePro,
      STRIPE_PRICE_SCALE: stripePriceScale,
    };

    // ── Cognito ──────────────────────────────────────────────────────────
    const userPool = new cognito.UserPool(this, "UserPool", {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      userVerification: {
        emailStyle: cognito.VerificationEmailStyle.CODE,
        emailSubject: "Confirm your email — CallPilot",
        emailBody: [
          '<div style="margin:0;padding:32px 16px;background:#f7f6f2;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;">',
          '<table role="presentation" align="center" width="440" cellpadding="0" cellspacing="0" style="width:440px;max-width:100%;background:#ffffff;border:1px solid #e6e2d9;border-radius:14px;">',
          '<tr><td style="padding:28px 32px 0;">',
          '<span style="display:inline-block;width:24px;height:24px;background:#0e8a5f;border-radius:7px;vertical-align:middle;"></span>',
          '<span style="vertical-align:middle;margin-left:8px;font-size:18px;font-weight:700;color:#1c1a17;">CallPilot</span>',
          '</td></tr>',
          '<tr><td style="padding:22px 32px 0;">',
          '<h1 style="margin:0;font-size:20px;font-weight:700;color:#1c1a17;">Confirm your email</h1>',
          '<p style="margin:10px 0 0;font-size:14px;line-height:1.55;color:#6f6c66;">Enter this code to verify your account and start handing off the calls you keep putting off.</p>',
          '</td></tr>',
          '<tr><td style="padding:20px 32px 0;">',
          '<div style="background:#f7f6f2;border:1px solid #e6e2d9;border-radius:10px;padding:18px;text-align:center;">',
          '<span style="font-size:30px;font-weight:700;letter-spacing:10px;color:#0e8a5f;font-family:Menlo,Consolas,monospace;">{####}</span>',
          '</div>',
          '</td></tr>',
          '<tr><td style="padding:18px 32px 30px;">',
          '<p style="margin:0;font-size:12px;line-height:1.5;color:#8d8a84;">If you didn\'t create a CallPilot account, you can safely ignore this email.</p>',
          '</td></tr>',
          '</table>',
          '<p style="text-align:center;margin:16px 0 0;font-size:11px;color:#a8a49c;">CallPilot — AI phone calls on your behalf</p>',
          '</div>',
        ].join(""),
      },
      standardAttributes: { email: { required: true, mutable: false } },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // dev/MVP
    });

    const userPoolClient = userPool.addClient("WebClient", {
      authFlows: { userSrp: true, userPassword: true },
      preventUserExistenceErrors: true,
      idTokenValidity: cdk.Duration.hours(8),
      accessTokenValidity: cdk.Duration.hours(8),
      refreshTokenValidity: cdk.Duration.days(30),
      oAuth: {
        callbackUrls: ["https://callpilot.example.com"],
        logoutUrls: ["https://callpilot.example.com"],
      },
    });

    // Hosted sign-in domain for the MCP OAuth flow (web app uses the SPA's own
    // login UI; this domain only serves /oauth2/* for MCP connectors). The
    // prefix is unique across ALL AWS accounts in the region — "callpilot-auth"
    // was already taken elsewhere.
    const authDomain = userPool.addDomain("AuthDomain", {
      cognitoDomain: { domainPrefix: "callpilot-login" },
    });

    const issuer = `https://cognito-idp.${this.region}.amazonaws.com/${userPool.userPoolId}`;
    const authorizer = new HttpJwtAuthorizer("JwtAuthorizer", issuer, {
      jwtAudience: [userPoolClient.userPoolClientId],
    });

    // ── Frontend hosting (created early so the app URL is available to the
    //    billing Lambdas for Stripe redirect targets) ─────────────────────
    const siteBucket = new s3.Bucket(this, "SiteBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });
    const distribution = new cloudfront.Distribution(this, "Distribution", {
      domainNames: ["callpilot.example.com"],
      certificate: acm.Certificate.fromCertificateArn(this, "SiteCert",
        "arn:aws:acm:us-east-1:123456789012:certificate/00000000-0000-0000-0000-000000000000"),
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(siteBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      defaultRootObject: "index.html",
      // SPA routing: serve index.html for unknown paths.
      errorResponses: [
        { httpStatus: 403, responseHttpStatus: 200, responsePagePath: "/index.html" },
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: "/index.html" },
      ],
    });
    const appUrl = `https://${distribution.distributionDomainName}`;

    // ── Lambdas ──────────────────────────────────────────────────────────
    const makeFn = (name: string, entryFile: string, opts?: Partial<nodejs.NodejsFunctionProps>) =>
      new nodejs.NodejsFunction(this, name, {
        entry: path.join(HANDLERS_DIR, entryFile),
        handler: "handler",
        runtime: lambda.Runtime.NODEJS_20_X,
        architecture: lambda.Architecture.ARM_64,
        memorySize: 512,
        timeout: cdk.Duration.seconds(29),
        depsLockFilePath: fs.existsSync(LOCK_FILE) ? LOCK_FILE : undefined,
        bundling: { minify: true, target: "node20", sourceMap: false },
        ...opts,
        environment: { TABLE_NAME: table.tableName, ...opts?.environment },
      });

    // Claude-calling functions run async with generous timeouts.
    const planFn = makeFn("PlanTaskFn", "planTask.ts", {
      timeout: cdk.Duration.minutes(5),
      environment: {
        ANTHROPIC_API_KEY: anthropicApiKey,
        // planTask now auto-launches the calls after planning.
        ELEVENLABS_API_KEY: elevenLabsApiKey,
        ELEVENLABS_AGENT_ID: elevenLabsAgentId,
        ELEVENLABS_PHONE_NUMBER_ID: elevenLabsPhoneNumberId,
        ELEVENLABS_SIP_PHONE_NUMBER_ID: elevenLabsSipPhoneNumberId,
      },
    });
    const reportFn = makeFn("GenerateReportFn", "generateReport.ts", {
      timeout: cdk.Duration.minutes(10),
      environment: { ANTHROPIC_API_KEY: anthropicApiKey },
    });

    const createTaskFn = makeFn("CreateTaskFn", "createTask.ts", {
      environment: { PLAN_FUNCTION_NAME: planFn.functionName },
    });
    const listTasksFn = makeFn("ListTasksFn", "listTasks.ts");
    // getTask reconciles in-flight calls against ElevenLabs and may trigger the
    // report, so it needs the ElevenLabs key + report function.
    const getTaskFn = makeFn("GetTaskFn", "getTask.ts", {
      environment: {
        ELEVENLABS_API_KEY: elevenLabsApiKey,
        REPORT_FUNCTION_NAME: reportFn.functionName,
      },
    });
    const webhookFn = makeFn("ElevenLabsWebhookFn", "elevenLabsWebhook.ts", {
      environment: {
        ELEVENLABS_WEBHOOK_SECRET: elevenLabsWebhookSecret,
        REPORT_FUNCTION_NAME: reportFn.functionName,
      },
    });

    // Conversational intake (Claude) — short, synchronous turns.
    const intakeFn = makeFn("IntakeFn", "intake.ts", {
      timeout: cdk.Duration.seconds(29),
      environment: { ANTHROPIC_API_KEY: anthropicApiKey },
    });

    // Streams a call's recording from ElevenLabs to the owner.
    const getCallAudioFn = makeFn("GetCallAudioFn", "getCallAudio.ts", {
      environment: { ELEVENLABS_API_KEY: elevenLabsApiKey },
    });

    // Cancel an in-progress call (manual hang up).
    const cancelCallFn = makeFn("CancelCallFn", "cancelCall.ts", {
      environment: {
        TWILIO_ACCOUNT_SID: twilioAccountSid,
        TWILIO_AUTH_TOKEN: twilioAuthToken,
        REPORT_FUNCTION_NAME: reportFn.functionName,
      },
    });

    // Budget monitor — ends calls that exceed their time budget (runs every minute).
    const sweepCallsFn = makeFn("SweepCallsFn", "sweepCalls.ts", {
      timeout: cdk.Duration.minutes(2),
      environment: {
        TWILIO_ACCOUNT_SID: twilioAccountSid,
        TWILIO_AUTH_TOKEN: twilioAuthToken,
        ELEVENLABS_API_KEY: elevenLabsApiKey,
        REPORT_FUNCTION_NAME: reportFn.functionName,
      },
    });
    const sweepDlq = new sqs.Queue(this, "SweepDlq", {
      retentionPeriod: cdk.Duration.days(14),
    });
    new events.Rule(this, "SweepSchedule", {
      schedule: events.Schedule.rate(cdk.Duration.minutes(1)),
      targets: [
        new targets.LambdaFunction(sweepCallsFn, { deadLetterQueue: sweepDlq, retryAttempts: 2 }),
      ],
    });

    // Account + billing.
    const getMeFn = makeFn("GetMeFn", "getMe.ts");
    const updateProfileFn = makeFn("UpdateProfileFn", "updateProfile.ts");
    const checkoutFn = makeFn("CreateCheckoutFn", "createCheckout.ts", {
      environment: { ...stripeEnv, APP_URL: appUrl },
    });
    const portalFn = makeFn("CreatePortalFn", "createPortal.ts", {
      environment: { ...stripeEnv, APP_URL: appUrl },
    });
    const promoFn = makeFn("RedeemPromoFn", "redeemPromo.ts", {
      environment: { ADMIN_PROMO_CODE: adminPromoCode },
    });

    // Scheduling (one-time + recurring cron).
    const createScheduleFn = makeFn("CreateScheduleFn", "createSchedule.ts");
    const listSchedulesFn = makeFn("ListSchedulesFn", "listSchedules.ts");
    const deleteScheduleFn = makeFn("DeleteScheduleFn", "deleteSchedule.ts");
    const runSchedulesFn = makeFn("RunSchedulesFn", "runSchedules.ts", {
      timeout: cdk.Duration.minutes(2),
      environment: { PLAN_FUNCTION_NAME: planFn.functionName },
    });
    const scheduleTickDlq = new sqs.Queue(this, "ScheduleTickDlq", {
      retentionPeriod: cdk.Duration.days(14),
    });
    new events.Rule(this, "ScheduleTick", {
      schedule: events.Schedule.rate(cdk.Duration.minutes(1)),
      targets: [
        new targets.LambdaFunction(runSchedulesFn, {
          deadLetterQueue: scheduleTickDlq,
          retryAttempts: 2,
        }),
      ],
    });
    const stripeWebhookFn = makeFn("StripeWebhookFn", "stripeWebhook.ts", {
      environment: { ...stripeEnv, STRIPE_WEBHOOK_SECRET: stripeWebhookSecret },
    });

    // OAuth discovery + RFC 7591 dynamic client registration for MCP clients.
    // Mints real Cognito app clients, so it needs CreateUserPoolClient.
    const mcpAuthFn = makeFn("McpAuthFn", "mcpAuth.ts", {
      memorySize: 256,
      environment: {
        USER_POOL_ID: userPool.userPoolId,
        COGNITO_DOMAIN_BASE: authDomain.baseUrl(),
      },
    });
    mcpAuthFn.addToRolePolicy(
      new cdk.aws_iam.PolicyStatement({
        actions: ["cognito-idp:CreateUserPoolClient"],
        resources: [userPool.userPoolArn],
      }),
    );

    // The MCP endpoint. Verifies Cognito access tokens in-Lambda (no gateway
    // authorizer — see backend/src/handlers/mcp.ts) and serves every tool, so
    // it needs the union of the task-read, task-create and cancel envs.
    const mcpFn = makeFn("McpFn", "mcp.ts", {
      environment: {
        USER_POOL_ID: userPool.userPoolId,
        COGNITO_DOMAIN_BASE: authDomain.baseUrl(),
        APP_URL: "https://callpilot.example.com",
        ELEVENLABS_API_KEY: elevenLabsApiKey,
        TWILIO_ACCOUNT_SID: twilioAccountSid,
        TWILIO_AUTH_TOKEN: twilioAuthToken,
        PLAN_FUNCTION_NAME: planFn.functionName,
        REPORT_FUNCTION_NAME: reportFn.functionName,
      },
    });

    // Cognito custom message trigger (Resend email delivery)
    const cognitoCustomMessageFn = makeFn("CognitoCustomMessageFn", "cognitoCustomMessage.ts", {
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
    });
    cognitoCustomMessageFn.addToRolePolicy(
      new cdk.aws_iam.PolicyStatement({
        actions: ["ssm:GetParameter"],
        resources: [`arn:aws:ssm:us-east-1:123456789012:parameter/callpilot/resend-api-key`],
      }),
    );
    // Wire the Lambda to Cognito
    const cfnUserPool = userPool.node.defaultChild as cdk.aws_cognito.CfnUserPool;
    cfnUserPool.lambdaConfig = {
      customMessage: cognitoCustomMessageFn.functionArn,
    };
    // Allow Cognito to invoke the Lambda
    cognitoCustomMessageFn.addPermission("AllowCognito", {
      principal: new cdk.aws_iam.ServicePrincipal("cognito-idp.amazonaws.com"),
      action: "lambda:InvokeFunction",
      sourceArn: userPool.userPoolArn,
    });

    // ── Cost guardrails ──────────────────────────────────────────────────
    // The shared ops topic every alarm in this stack ends up on (OpsMonitoring
    // resolves the same ARN by convention).
    const opsAlertsTopicArn = `arn:aws:sns:${this.region}:${this.account}:ops-alerts`;

    // AWS Budgets can only notify an SNS topic whose access policy names
    // budgets.amazonaws.com. ops-alerts is owned by another stack
    // (your-org/ops) and has no policy resource of its own, so
    // attaching one from here would replace its default policy and risk
    // silencing the whole fleet's alerting. The budget gets its own topic, and
    // BudgetAlertFn forwards from there into ops-alerts.
    const budgetTopic = new sns.Topic(this, "BudgetAlertsTopic", {
      topicName: "callpilot-budget-alerts",
      displayName: "CallPilot budget alerts",
    });
    // Conditions are AWS's documented confused-deputy pair for this path
    // (cost-management/latest/userguide/budgets-sns-policy.html).
    const budgetTopicPolicy = budgetTopic.addToResourcePolicy(
      new cdk.aws_iam.PolicyStatement({
        sid: "AllowBudgetsPublish",
        principals: [new cdk.aws_iam.ServicePrincipal("budgets.amazonaws.com")],
        actions: ["sns:Publish"],
        resources: [budgetTopic.topicArn],
        conditions: {
          StringEquals: { "aws:SourceAccount": this.account },
          ArnLike: { "aws:SourceArn": `arn:aws:budgets::${this.account}:*` },
        },
      }),
    );

    // Budgets publishes plain text; triage expects CloudWatch-alarm JSON. See
    // backend/src/handlers/budgetAlert.ts.
    // A budget alert that exhausts Lambda's async retries would otherwise be
    // dropped, which is the exact failure this path exists to prevent — park it
    // in a DLQ instead and alarm on the queue (see allFns below). The same queue
    // takes SNS-side delivery failures.
    const budgetAlertDlq = new sqs.Queue(this, "BudgetAlertDlq", {
      retentionPeriod: cdk.Duration.days(14),
    });
    const budgetAlertFn = makeFn("BudgetAlertFn", "budgetAlert.ts", {
      memorySize: 256,
      timeout: cdk.Duration.seconds(30),
      deadLetterQueue: budgetAlertDlq,
      environment: {
        OPS_ALERTS_TOPIC_ARN: opsAlertsTopicArn,
        OPS_PROJECT,
        OPS_REPO,
        BUDGET_NAME,
      },
    });
    budgetAlertFn.addToRolePolicy(
      new cdk.aws_iam.PolicyStatement({
        actions: ["sns:Publish"],
        resources: [opsAlertsTopicArn],
      }),
    );
    budgetTopic.addSubscription(
      new snsSubs.LambdaSubscription(budgetAlertFn, { deadLetterQueue: budgetAlertDlq }),
    );

    // Monthly cost tripwire. This is an ACCOUNT-wide budget (123456789012 is
    // shared with the rest of the fleet) and it only sees AWS spend — the
    // Anthropic, ElevenLabs and Twilio bills are outside AWS entirely, which is
    // why the intake-rate alarm below exists as the fast proxy for those.
    // Credits and refunds are excluded so the tripwire tracks real usage rather
    // than what is left after promotional credit is applied.
    const thresholds = [50, 80, 100].map((threshold) => ({
      notification: {
        notificationType: "ACTUAL",
        comparisonOperator: "GREATER_THAN",
        threshold,
        thresholdType: "PERCENTAGE",
      },
      subscribers: [{ subscriptionType: "SNS", address: budgetTopic.topicArn }],
    }));
    const budget = new budgets.CfnBudget(this, "MonthlyCostBudget", {
      budget: {
        budgetName: BUDGET_NAME,
        budgetType: "COST",
        timeUnit: "MONTHLY",
        budgetLimit: { amount: MONTHLY_BUDGET_USD, unit: "USD" },
        costTypes: { includeCredit: false, includeRefund: false },
      },
      notificationsWithSubscribers: [
        ...thresholds,
        // Forecast crossing the cap is the one that arrives while there is
        // still a month left to do something about it.
        {
          notification: {
            notificationType: "FORECASTED",
            comparisonOperator: "GREATER_THAN",
            threshold: 100,
            thresholdType: "PERCENTAGE",
          },
          subscribers: [{ subscriptionType: "SNS", address: budgetTopic.topicArn }],
        },
      ],
    });
    // AWS Budgets validates that it may publish to the topic at CREATE time,
    // but the budget only references the topic ARN — CloudFormation sees no
    // dependency on the separate TopicPolicy resource and is free to create the
    // budget first, failing the deploy non-deterministically.
    if (budgetTopicPolicy.policyDependable) {
      budget.node.addDependency(budgetTopicPolicy.policyDependable);
    }

    // Cost data lags hours behind reality, so the budget alone can't catch a
    // scripted abuser mid-run. Invocation rate on the public /intake endpoint
    // is the same signal available in minutes.
    const intakeLogGroup = `/aws/lambda/${intakeFn.functionName}`;
    new cloudwatch.Alarm(this, "IntakeRateAlarm", {
      alarmName: `${OPS_PROJECT}-IntakeFn-invocation-rate`,
      alarmDescription: JSON.stringify({
        project: OPS_PROJECT,
        repo: OPS_REPO,
        fn: "IntakeFn",
        kind: "invocation-rate",
        logGroup: intakeLogGroup,
      }),
      metric: intakeFn.metricInvocations({ period: cdk.Duration.hours(1), statistic: "Sum" }),
      threshold: INTAKE_INVOCATIONS_PER_HOUR,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    }).addAlarmAction(
      new cwactions.SnsAction(sns.Topic.fromTopicArn(this, "OpsAlertsTopic", opsAlertsTopicArn)),
    );

    // Every-minute scheduled functions tolerate a couple of transient errors
    // per period so a single blip doesn't open a bug issue.
    const allFns: MonitoredFn[] = [
      { fn: planFn, name: "PlanTaskFn" },
      { fn: reportFn, name: "GenerateReportFn" },
      // CreateTaskFn invocations ≈ calls requested — business-volume anomaly.
      { fn: createTaskFn, name: "CreateTaskFn", businessMetric: true },
      { fn: listTasksFn, name: "ListTasksFn" },
      { fn: getTaskFn, name: "GetTaskFn" },
      { fn: webhookFn, name: "ElevenLabsWebhookFn" },
      { fn: intakeFn, name: "IntakeFn" },
      { fn: getCallAudioFn, name: "GetCallAudioFn" },
      { fn: cancelCallFn, name: "CancelCallFn" },
      { fn: cognitoCustomMessageFn, name: "CognitoCustomMessageFn" },
      { fn: sweepCallsFn, name: "SweepCallsFn", errorsPerPeriod: 3, dlq: sweepDlq, scheduleRatePerHour: 60 },
      { fn: getMeFn, name: "GetMeFn" },
      { fn: updateProfileFn, name: "UpdateProfileFn" },
      { fn: checkoutFn, name: "CreateCheckoutFn" },
      { fn: portalFn, name: "CreatePortalFn" },
      { fn: promoFn, name: "RedeemPromoFn" },
      { fn: stripeWebhookFn, name: "StripeWebhookFn" },
      { fn: createScheduleFn, name: "CreateScheduleFn" },
      { fn: listSchedulesFn, name: "ListSchedulesFn" },
      { fn: deleteScheduleFn, name: "DeleteScheduleFn" },
      { fn: runSchedulesFn, name: "RunSchedulesFn", errorsPerPeriod: 3, dlq: scheduleTickDlq, scheduleRatePerHour: 60 },
      { fn: mcpAuthFn, name: "McpAuthFn" },
      { fn: mcpFn, name: "McpFn" },
      // If the budget forwarder breaks, budget alerts vanish silently.
      { fn: budgetAlertFn, name: "BudgetAlertFn", dlq: budgetAlertDlq },
    ];
    for (const { fn } of allFns) {
      // The budget forwarder is monitored like the rest but never reads or
      // writes the table — it only republishes to SNS.
      if (fn === budgetAlertFn) continue;
      table.grantReadWriteData(fn);
    }

    new OpsMonitoring(this, "Ops", {
      project: OPS_PROJECT,
      repo: OPS_REPO,
      // Node runtime: console.error / runtime invoke errors log an ERROR level.
      runtimeDefaultPattern: '?"ERROR" ?"Task timed out"',
      functions: allFns,
    });
    planFn.grantInvoke(createTaskFn);
    planFn.grantInvoke(runSchedulesFn);
    reportFn.grantInvoke(webhookFn);
    reportFn.grantInvoke(getTaskFn);
    reportFn.grantInvoke(sweepCallsFn);
    reportFn.grantInvoke(cancelCallFn);
    planFn.grantInvoke(mcpFn);
    reportFn.grantInvoke(mcpFn);

    // ── HTTP API ─────────────────────────────────────────────────────────
    const api = new apigwv2.HttpApi(this, "Api", {
      apiName: "callpilot-api",
      corsPreflight: {
        allowOrigins: ["*"],
        allowMethods: [apigwv2.CorsHttpMethod.ANY],
        allowHeaders: ["*"],
        // Browser-based MCP clients (e.g. MCP Inspector) read these.
        exposeHeaders: ["mcp-session-id", "mcp-protocol-version"],
      },
    });

    // Authenticated routes (Cognito JWT required).
    const authed: { path: string; method: apigwv2.HttpMethod; id: string; fn: nodejs.NodejsFunction }[] = [
      { path: "/me", method: apigwv2.HttpMethod.GET, id: "GetMeInt", fn: getMeFn },
      { path: "/me/profile", method: apigwv2.HttpMethod.PUT, id: "ProfileInt", fn: updateProfileFn },
      { path: "/tasks", method: apigwv2.HttpMethod.POST, id: "CreateTaskInt", fn: createTaskFn },
      { path: "/tasks", method: apigwv2.HttpMethod.GET, id: "ListTasksInt", fn: listTasksFn },
      { path: "/tasks/{taskId}", method: apigwv2.HttpMethod.GET, id: "GetTaskInt", fn: getTaskFn },
      { path: "/tasks/{taskId}/calls/{callId}/audio", method: apigwv2.HttpMethod.GET, id: "CallAudioInt", fn: getCallAudioFn },
      { path: "/tasks/{taskId}/calls/{callId}/cancel", method: apigwv2.HttpMethod.POST, id: "CancelCallInt", fn: cancelCallFn },
      { path: "/schedules", method: apigwv2.HttpMethod.POST, id: "CreateSchedInt", fn: createScheduleFn },
      { path: "/schedules", method: apigwv2.HttpMethod.GET, id: "ListSchedInt", fn: listSchedulesFn },
      { path: "/schedules/{scheduleId}", method: apigwv2.HttpMethod.DELETE, id: "DeleteSchedInt", fn: deleteScheduleFn },
      { path: "/billing/checkout", method: apigwv2.HttpMethod.POST, id: "CheckoutInt", fn: checkoutFn },
      { path: "/billing/portal", method: apigwv2.HttpMethod.POST, id: "PortalInt", fn: portalFn },
      { path: "/billing/promo", method: apigwv2.HttpMethod.POST, id: "PromoInt", fn: promoFn },
    ];
    for (const r of authed) {
      api.addRoutes({
        path: r.path,
        methods: [r.method],
        integration: new HttpLambdaIntegration(r.id, r.fn),
        authorizer,
      });
    }

    // Public intake — anonymous visitors describe their call before signing up;
    // registration happens implicitly when they go to place the call. Throttled
    // (below) since it drives a paid LLM endpoint.
    api.addRoutes({
      path: "/intake",
      methods: [apigwv2.HttpMethod.POST],
      integration: new HttpLambdaIntegration("IntakeInt", intakeFn),
    });

    // OAuth discovery + dynamic client registration for MCP connectors. All
    // public by design: the well-known docs are metadata, and /oauth/register
    // is throttled hard below (it mints Cognito app clients).
    const mcpAuthInt = new HttpLambdaIntegration("McpAuthInt", mcpAuthFn);
    for (const p of [
      "/.well-known/oauth-protected-resource",
      "/.well-known/oauth-protected-resource/{proxy+}",
      "/.well-known/oauth-authorization-server",
      "/.well-known/oauth-authorization-server/{proxy+}",
      "/.well-known/openid-configuration",
    ]) {
      api.addRoutes({ path: p, methods: [apigwv2.HttpMethod.GET], integration: mcpAuthInt });
    }
    const registerRoutes = api.addRoutes({
      path: "/oauth/register",
      methods: [apigwv2.HttpMethod.POST],
      integration: mcpAuthInt,
    });
    // GET/DELETE are routed too so the SDK can answer spec-correct 405s
    // (stateless server — no SSE stream, no sessions).
    api.addRoutes({
      path: "/mcp",
      methods: [apigwv2.HttpMethod.POST, apigwv2.HttpMethod.GET, apigwv2.HttpMethod.DELETE],
      integration: new HttpLambdaIntegration("McpInt", mcpFn),
    });

    // Throttle the whole API (protects the public /intake endpoint from abuse).
    const defaultStage = api.defaultStage?.node.defaultChild as apigwv2.CfnStage | undefined;
    if (defaultStage) {
      // Per-route settings 404 the stage update if applied before the route
      // exists — CFN has no implicit Stage→Route dependency.
      for (const r of registerRoutes) defaultStage.node.addDependency(r);
      defaultStage.defaultRouteSettings = {
        throttlingRateLimit: 10,
        throttlingBurstLimit: 20,
      };
      defaultStage.routeSettings = {
        // Registration creates Cognito app clients — keep it slow.
        // Raw CFN JSON (untyped map) — keys must be PascalCase, unlike defaultRouteSettings.
        "POST /oauth/register": { ThrottlingRateLimit: 1, ThrottlingBurstLimit: 5 },
      };
    }

    // Public webhook routes (verified by signature, not JWT).
    api.addRoutes({
      path: "/webhooks/elevenlabs",
      methods: [apigwv2.HttpMethod.POST],
      integration: new HttpLambdaIntegration("WebhookInt", webhookFn),
    });
    api.addRoutes({
      path: "/webhooks/stripe",
      methods: [apigwv2.HttpMethod.POST],
      integration: new HttpLambdaIntegration("StripeWebhookInt", stripeWebhookFn),
    });

    // ── Publish the built frontend (bucket + distribution created above) ──
    // Only deploy site assets if the frontend has been built.
    if (fs.existsSync(FRONTEND_DIST)) {
      new s3deploy.BucketDeployment(this, "DeploySite", {
        sources: [s3deploy.Source.asset(FRONTEND_DIST)],
        destinationBucket: siteBucket,
        distribution,
        distributionPaths: ["/*"],
      });
    } else {
      cdk.Annotations.of(this).addWarning(
        "frontend/dist not found — run `npm run build` in frontend/ and redeploy to publish the web app.",
      );
    }

    // ── Outputs ──────────────────────────────────────────────────────────
    new cdk.CfnOutput(this, "ApiUrl", { value: api.apiEndpoint });
    new cdk.CfnOutput(this, "ElevenLabsWebhookUrl", { value: `${api.apiEndpoint}/webhooks/elevenlabs` });
    new cdk.CfnOutput(this, "StripeWebhookUrl", { value: `${api.apiEndpoint}/webhooks/stripe` });
    new cdk.CfnOutput(this, "WebUrl", { value: appUrl });
    new cdk.CfnOutput(this, "UserPoolId", { value: userPool.userPoolId });
    new cdk.CfnOutput(this, "UserPoolClientId", { value: userPoolClient.userPoolClientId });
    new cdk.CfnOutput(this, "CognitoHostedDomain", { value: authDomain.baseUrl() });
    new cdk.CfnOutput(this, "McpUrl", { value: `${api.apiEndpoint}/mcp` });
  }
}

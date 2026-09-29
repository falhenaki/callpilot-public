// ops-monitoring v1 — canonical copy: github.com/your-org/ops/templates/ops-monitoring.ts
// Copy this file into <project>/infra/lib/ and wire it after your Lambdas are
// defined. Alarms publish to the shared "ops-alerts" SNS topic (OpsStack in
// the ops repo), whose triage Lambda files deduped GitHub issues.
//
// Modes: `prelaunch` (the default) is the cheap shape for a project with no
// real users yet — ONE account-wide `<project>-All-errors` alarm on the
// undimensioned AWS/Lambda Errors metric (each project has its own account, so
// that aggregate is "any function in this project errored"), plus every DLQ
// alarm and every `extraLogAlarms` entry. Per-function errors / throttles /
// log-errors / liveness / anomaly alarms are `live` only. Log groups are kept
// in both modes so flipping to `live` never trips the caveat below and
// prelaunch never deletes (then orphans) a function's logs.
//
// Caveat: the log-pattern block CREATES the function's log group as a CFN
// resource (so it deploys on a fresh account). If the function ever ran while
// `logErrorPattern: false` — or before this construct existed — Lambda has
// auto-created a same-named group and the CREATE fails with "already exists".
// To flip the pattern on for such a function, delete the auto-created group
// immediately before the deploy's changeset is created (it will be recreated
// managed, with 1-month retention). Do NOT ship a new function with
// `logErrorPattern: false` unless you accept that dance later.

import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cwactions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as logs from "aws-cdk-lib/aws-logs";
import * as sns from "aws-cdk-lib/aws-sns";
import * as sqs from "aws-cdk-lib/aws-sqs";

export interface MonitoredFn {
  fn: lambda.IFunction;
  /** Short stable name used in alarm names and issue titles, e.g. "ApiFn". */
  name: string;
  /** Alarm when this DLQ has any visible messages. */
  dlq?: sqs.IQueue;
  /** Errors tolerated per 5-min period before alarming. Default 1. Raise for
   *  functions invoked every minute so a single transient blip stays quiet. */
  errorsPerPeriod?: number;
  /** Override the log filter pattern for this function; false disables it. */
  logErrorPattern?: string | false;
  /** Extra log-pattern alarms for this function, each with its own threshold
   *  (default 1). For signals the generic error alarm would swallow — e.g. a
   *  single forfeited billing charge on a function whose errorsPerPeriod is
   *  raised to tolerate transient blips. */
  extraLogAlarms?: { name: string; pattern: string; threshold?: number }[];
  /** For SCHEDULED functions: how often it's expected to run, per hour
   *  (e.g. every-5-min = 12, every-minute = 60). Adds a liveness alarm that
   *  fires if the function STOPS running entirely — the silent-failure class
   *  plain error alarms miss. Omit for request-driven functions. */
  scheduleRatePerHour?: number;
  /** Mark this function's invocation rate as a business signal. Adds a
   *  CloudWatch anomaly-detection alarm: the ML band learns normal volume and
   *  fires on a sharp drop/spike. Age/usage-aware — new or zero-traffic
   *  projects get a wide band (no false alarms) that tightens as history grows. */
  businessMetric?: boolean;
}

/** `prelaunch`: one account-wide errors alarm + DLQs + extraLogAlarms.
 *  `live`: the full per-function alarm set. */
export type OpsMonitoringMode = "prelaunch" | "live";

export interface OpsMonitoringProps {
  /** Short project slug used in alarm names, e.g. "submitbox". */
  project: string;
  /** GitHub repo that should receive bug issues, e.g. "your-org/callpilot". */
  repo: string;
  functions: MonitoredFn[];
  /** Project-wide default log filter pattern.
   *  Python: '?"[ERROR]" ?"Traceback"'  Node: '?"ERROR" ?"\\"level\\":\\"error\\""' */
  runtimeDefaultPattern?: string;
  /** Defaults to the conventional ops-alerts topic in this account/region. */
  alertsTopicArn?: string;
  /** Emit a per-function throttle alarm. Default true. Set false for a project
   *  that sets no reserved concurrency and runs well below the account limit —
   *  throttles never fire there, so the alarm is pure per-alarm cost. Errors,
   *  log-errors, dlq and liveness are unaffected. */
  throttleAlarms?: boolean;
  /** Default "prelaunch". Set "live" at launch for per-function alarms. */
  mode?: OpsMonitoringMode;
}

export class OpsMonitoring extends Construct {
  readonly mode: OpsMonitoringMode;

  constructor(scope: Construct, id: string, props: OpsMonitoringProps) {
    super(scope, id);
    this.mode = props.mode ?? "prelaunch";
    const live = this.mode === "live";

    const stack = cdk.Stack.of(this);
    const topic = sns.Topic.fromTopicArn(
      this,
      "AlertsTopic",
      props.alertsTopicArn ?? `arn:aws:sns:${stack.region}:${stack.account}:ops-alerts`
    );
    const alert = new cwactions.SnsAction(topic);
    const defaultPattern = props.runtimeDefaultPattern ?? '?"ERROR" ?"Traceback"';

    const describe = (fn: string, kind: string, logGroup?: string) =>
      JSON.stringify({ project: props.project, repo: props.repo, fn, kind, logGroup });

    if (!live) {
      // No dimensions: Lambda's account+region aggregate across every function.
      new cloudwatch.Alarm(this, "AllErrors", {
        alarmName: `${props.project}-All-errors`,
        alarmDescription: describe("All", "errors", ""),
        metric: new cloudwatch.Metric({
          namespace: "AWS/Lambda",
          metricName: "Errors",
          period: cdk.Duration.minutes(5),
          statistic: "Sum",
        }),
        threshold: 1,
        evaluationPeriods: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }).addAlarmAction(alert);
    }

    for (const m of props.functions) {
      const logGroupName = `/aws/lambda/${m.fn.functionName}`;
      const threshold = m.errorsPerPeriod ?? 1;

      if (live) {
        new cloudwatch.Alarm(this, `${m.name}Errors`, {
          alarmName: `${props.project}-${m.name}-errors`,
          alarmDescription: describe(m.name, "errors", logGroupName),
          metric: m.fn.metricErrors({ period: cdk.Duration.minutes(5), statistic: "Sum" }),
          threshold,
          evaluationPeriods: 2,
          comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }).addAlarmAction(alert);
      }

      // Sustained throttling still alarms in ~10 min; a single burst on the
      // every-minute schedulers (EventBridge retries those deliveries) no
      // longer files a bug issue. Matches ops-monitoring v2.1 upstream.
      if (live && (props.throttleAlarms ?? true)) {
        new cloudwatch.Alarm(this, `${m.name}Throttles`, {
          alarmName: `${props.project}-${m.name}-throttles`,
          alarmDescription: describe(m.name, "throttles", logGroupName),
          metric: m.fn.metricThrottles({ period: cdk.Duration.minutes(5), statistic: "Sum" }),
          threshold: 1,
          evaluationPeriods: 2,
          comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }).addAlarmAction(alert);
      }

      const pattern = m.logErrorPattern ?? defaultPattern;
      const extras = m.extraLogAlarms ?? [];
      // Create the log group (CDK) so metric filters deploy on a fresh account
      // where the function has never run. Lambda logs into this same-named group.
      // Only when something actually filters on it, so `logErrorPattern: false`
      // with no extras still creates nothing.
      const logGroup =
        pattern !== false || extras.length > 0
          ? new logs.LogGroup(this, `${m.name}LogGroup`, {
              logGroupName,
              retention: logs.RetentionDays.ONE_MONTH,
              removalPolicy: cdk.RemovalPolicy.DESTROY,
            })
          : undefined;

      if (live && pattern !== false && logGroup) {
        const filter = new logs.MetricFilter(this, `${m.name}LogErrors`, {
          logGroup,
          filterPattern: logs.FilterPattern.literal(pattern),
          metricNamespace: `Ops/${props.project}`,
          metricName: `${m.name}LogErrors`,
          metricValue: "1",
        });
        new cloudwatch.Alarm(this, `${m.name}LogErrorsAlarm`, {
          alarmName: `${props.project}-${m.name}-log-errors`,
          alarmDescription: describe(m.name, "log-errors", logGroupName),
          metric: filter.metric({ period: cdk.Duration.minutes(5), statistic: "Sum" }),
          threshold,
          evaluationPeriods: 2,
          comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }).addAlarmAction(alert);
      }

      for (const extra of extras) {
        if (!logGroup) continue;
        const extraFilter = new logs.MetricFilter(this, `${m.name}${extra.name}Filter`, {
          logGroup,
          filterPattern: logs.FilterPattern.literal(extra.pattern),
          metricNamespace: `Ops/${props.project}`,
          metricName: `${m.name}${extra.name}`,
          metricValue: "1",
        });
        new cloudwatch.Alarm(this, `${m.name}${extra.name}Alarm`, {
          alarmName: `${props.project}-${m.name}-${extra.name.toLowerCase()}`,
          alarmDescription: describe(m.name, extra.name.toLowerCase(), logGroupName),
          metric: extraFilter.metric({ period: cdk.Duration.minutes(5), statistic: "Sum" }),
          threshold: extra.threshold ?? 1,
          evaluationPeriods: 1,
          comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }).addAlarmAction(alert);
      }

      if (m.dlq) {
        new cloudwatch.Alarm(this, `${m.name}Dlq`, {
          alarmName: `${props.project}-${m.name}-dlq`,
          alarmDescription: describe(m.name, "dlq", logGroupName),
          metric: m.dlq.metricApproximateNumberOfMessagesVisible({
            period: cdk.Duration.minutes(5),
            statistic: "Maximum",
          }),
          threshold: 1,
          evaluationPeriods: 1,
          comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }).addAlarmAction(alert);
      }

      // A1 — liveness: a scheduled function that STOPS running emits no errors,
      // so error alarms stay silent. Alarm if Invocations < 1 over a window of
      // ~3 expected intervals. treatMissingData BREACHING: no data == not running.
      if (live && m.scheduleRatePerHour && m.scheduleRatePerHour > 0) {
        const intervalMin = 60 / m.scheduleRatePerHour;
        const windowMin = Math.max(15, Math.ceil(intervalMin * 3));
        new cloudwatch.Alarm(this, `${m.name}Liveness`, {
          alarmName: `${props.project}-${m.name}-liveness`,
          alarmDescription: describe(m.name, "liveness", logGroupName),
          metric: m.fn.metricInvocations({ period: cdk.Duration.minutes(windowMin), statistic: "Sum" }),
          threshold: 1,
          evaluationPeriods: 1,
          comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
          treatMissingData: cloudwatch.TreatMissingData.BREACHING,
        }).addAlarmAction(alert);
      }

      // A3 — business-volume anomaly: ML band on invocation rate. Wide (no
      // alarms) until enough history accrues, then fires on sharp drop/spike.
      if (live && m.businessMetric) {
        const invocations = m.fn.metricInvocations({ period: cdk.Duration.hours(1), statistic: "Sum" });
        const anomaly = new cloudwatch.CfnAnomalyDetector(this, `${m.name}AnomalyDetector`, {
          namespace: "AWS/Lambda",
          metricName: "Invocations",
          stat: "Sum",
          dimensions: [{ name: "FunctionName", value: m.fn.functionName }],
        });
        const alarm = new cloudwatch.CfnAlarm(this, `${m.name}AnomalyAlarm`, {
          alarmName: `${props.project}-${m.name}-anomaly`,
          alarmDescription: describe(m.name, "anomaly", logGroupName),
          comparisonOperator: "LessThanLowerOrGreaterThanUpperThreshold",
          evaluationPeriods: 2,
          thresholdMetricId: "ad1",
          treatMissingData: "notBreaching",
          alarmActions: [topic.topicArn],
          metrics: [
            {
              id: "m1",
              metricStat: {
                metric: { namespace: "AWS/Lambda", metricName: "Invocations", dimensions: [{ name: "FunctionName", value: m.fn.functionName }] },
                period: 3600,
                stat: "Sum",
              },
              returnData: true,
            },
            { id: "ad1", expression: "ANOMALY_DETECTION_BAND(m1, 2)", label: "expected band", returnData: true },
          ],
        });
        alarm.addDependency(anomaly);
        void invocations;
      }
    }
  }
}

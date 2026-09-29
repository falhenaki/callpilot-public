import { describe, expect, it } from "vitest";
import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as sqs from "aws-cdk-lib/aws-sqs";
import { OpsMonitoring, OpsMonitoringMode } from "../lib/ops-monitoring";

// A small fixture with every shape callpilot uses: plain request-driven fns, a
// scheduled fn with a DLQ + raised threshold + extra log alarm, a
// businessMetric fn, and a second DLQ.
function synth(mode?: OpsMonitoringMode) {
  const app = new cdk.App();
  const stack = new cdk.Stack(app, "T", { env: { account: "111111111111", region: "us-east-1" } });
  const fn = (id: string) =>
    new lambda.Function(stack, id, {
      functionName: id,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "index.handler",
      code: lambda.Code.fromInline("exports.handler = async () => {}"),
    });
  new OpsMonitoring(stack, "Ops", {
    project: "proj",
    repo: "owner/proj",
    runtimeDefaultPattern: '?"ERROR"',
    throttleAlarms: false,
    ...(mode ? { mode } : {}),
    functions: [
      { fn: fn("ApiFn"), name: "ApiFn" },
      { fn: fn("CreateFn"), name: "CreateFn", businessMetric: true },
      {
        fn: fn("SweepFn"),
        name: "SweepFn",
        errorsPerPeriod: 3,
        dlq: new sqs.Queue(stack, "SweepDlq"),
        scheduleRatePerHour: 60,
        extraLogAlarms: [{ name: "BillingWriteOffs", pattern: '"BILLING WRITE-OFF"' }],
      },
      { fn: fn("ForwardFn"), name: "ForwardFn", dlq: new sqs.Queue(stack, "ForwardDlq") },
    ],
  });
  return Template.fromStack(stack);
}

function alarmNames(t: Template): string[] {
  const names = [
    ...Object.values(t.findResources("AWS::CloudWatch::Alarm")).map((r) => r.Properties.AlarmName),
  ];
  return names.sort();
}

describe("OpsMonitoring prelaunch (default)", () => {
  const t = synth();

  it("keeps only All-errors, the DLQs and the extra log alarm", () => {
    expect(alarmNames(t)).toEqual([
      "proj-All-errors",
      "proj-ForwardFn-dlq",
      "proj-SweepFn-billingwriteoffs",
      "proj-SweepFn-dlq",
    ]);
    t.resourceCountIs("AWS::CloudWatch::AnomalyDetector", 0);
    // Only the extra alarm's filter survives; the per-function log-errors ones go.
    t.resourceCountIs("AWS::Logs::MetricFilter", 1);
  });

  it("All-errors is the undimensioned account-wide Lambda Errors aggregate", () => {
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "proj-All-errors",
      Namespace: "AWS/Lambda",
      MetricName: "Errors",
      Dimensions: Match.absent(),
      Statistic: "Sum",
      Period: 300,
      Threshold: 1,
      EvaluationPeriods: 1,
      ComparisonOperator: "GreaterThanOrEqualToThreshold",
      TreatMissingData: "notBreaching",
      AlarmActions: ["arn:aws:sns:us-east-1:111111111111:ops-alerts"],
      AlarmDescription: JSON.stringify({
        project: "proj",
        repo: "owner/proj",
        fn: "All",
        kind: "errors",
        logGroup: "",
      }),
    });
  });

  it("keeps every log group so flipping to live never collides with an unmanaged one", () => {
    t.resourceCountIs("AWS::Logs::LogGroup", 4);
  });
});

describe("OpsMonitoring live", () => {
  const t = synth("live");

  it("emits the full per-function set and no All-errors alarm", () => {
    expect(alarmNames(t)).toEqual([
      "proj-ApiFn-errors",
      "proj-ApiFn-log-errors",
      "proj-CreateFn-anomaly",
      "proj-CreateFn-errors",
      "proj-CreateFn-log-errors",
      "proj-ForwardFn-dlq",
      "proj-ForwardFn-errors",
      "proj-ForwardFn-log-errors",
      "proj-SweepFn-billingwriteoffs",
      "proj-SweepFn-dlq",
      "proj-SweepFn-errors",
      "proj-SweepFn-liveness",
      "proj-SweepFn-log-errors",
    ]);
    t.resourceCountIs("AWS::CloudWatch::AnomalyDetector", 1);
    t.resourceCountIs("AWS::Logs::MetricFilter", 5);
    t.resourceCountIs("AWS::Logs::LogGroup", 4);
  });

  it("per-function errors alarms keep their dimension and threshold", () => {
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "proj-SweepFn-errors",
      Dimensions: [{ Name: "FunctionName", Value: Match.anyValue() }],
      Threshold: 3,
      EvaluationPeriods: 2,
    });
  });
});

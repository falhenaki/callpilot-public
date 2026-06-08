#!/usr/bin/env node
import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as dotenv from "dotenv";
import { CallPilotStack } from "../lib/callpilot-stack";

// Load secrets from the repo-root .env (see .env.example).
dotenv.config({ path: path.join(__dirname, "../../.env") });

const app = new cdk.App();
new CallPilotStack(app, "CallPilotStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});

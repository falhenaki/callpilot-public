import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

const TABLE_NAME = process.env.TABLE_NAME ?? "";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

/**
 * A Cognito app client minted through the RFC 7591 dynamic-registration
 * endpoint. MCP connectors (claude.ai, Claude Code, ChatGPT, …) re-register on
 * every install, so registrations are deduped by a fingerprint of the request:
 * an identical (client_name, redirect_uris) pair reuses the existing client
 * instead of growing the user pool.
 */
export interface DcrClient {
  fingerprint: string;
  clientId: string;
  clientName?: string;
  redirectUris: string[];
  createdAt: string;
}

export async function getDcrClient(fingerprint: string): Promise<DcrClient | null> {
  const res = await doc.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: `DCR#${fingerprint}`, SK: "CLIENT" } }),
  );
  if (!res.Item) return null;
  const { PK, SK, type, ...rest } = res.Item;
  return rest as DcrClient;
}

export async function putDcrClient(client: DcrClient): Promise<void> {
  await doc.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: { PK: `DCR#${client.fingerprint}`, SK: "CLIENT", type: "dcrClient", ...client },
    }),
  );
}

/**
 * Bump the lifetime registration counter, refusing past `max`. The cap is a
 * tripwire well below Cognito's 10k-clients-per-pool quota; dedupe keeps normal
 * growth to ~one client per connector instance.
 */
export async function incrementDcrCount(max: number): Promise<boolean> {
  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: "MCP#DCR", SK: "COUNT" },
        UpdateExpression: "ADD #count :one",
        ConditionExpression: "attribute_not_exists(#count) OR #count < :max",
        ExpressionAttributeNames: { "#count": "count" },
        ExpressionAttributeValues: { ":one": 1, ":max": max },
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
    throw err;
  }
}

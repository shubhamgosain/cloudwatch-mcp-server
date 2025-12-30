/**
 * AWS CloudWatch Schema
 * 
 * Defines configuration schemas for direct AWS CloudWatch access.
 * 
 * Authentication is handled via AWS default credential chain:
 * - IAM role (ECS, EC2, Lambda)
 * - Environment variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
 * - ~/.aws/credentials file
 * 
 * Agents do not need to provide credentials - they're configured at deployment.
 */

import { z } from "zod";

// Environment-based defaults
export const AWS_CLOUDWATCH_CONFIG = {
  region: process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1",
};

/**
 * Base AWS schema - only region exposed to agents
 * Credentials come from default credential chain only.
 */
export const awsAuthSchema = {
  region: z.string()
    .describe("AWS region (e.g., 'us-east-1', 'eu-west-1'). Uses AWS_REGION env var if not specified.")
    .optional(),
};

/**
 * Schema for querying CloudWatch metrics
 */
export const cwQueryMetricSchema = z.object({
  ...awsAuthSchema,
  namespace: z.string()
    .describe("CloudWatch namespace (e.g., 'AWS/EC2', 'AWS/Lambda', 'AWS/RDS')"),
  metricName: z.string()
    .describe("Name of the metric to query"),
  dimensions: z.record(z.string())
    .describe("Metric dimensions as key-value pairs (e.g., {\"InstanceId\": \"i-1234567890abcdef0\"})")
    .optional(),
  statistic: z.enum(["Average", "Sum", "Minimum", "Maximum", "SampleCount"])
    .describe("Statistic to retrieve")
    .default("Average"),
  period: z.number()
    .describe("Period in seconds (e.g., 300 for 5 minutes)")
    .default(300),
  startTime: z.string()
    .describe("Start time (ISO 8601 format or relative like 'now-1h')")
    .default("now-1h"),
  endTime: z.string()
    .describe("End time (ISO 8601 format or 'now')")
    .default("now"),
});

/**
 * Schema for listing CloudWatch namespaces
 */
export const cwListNamespacesSchema = z.object({
  ...awsAuthSchema,
});

/**
 * Schema for listing metrics in a namespace
 */
export const cwListMetricsSchema = z.object({
  ...awsAuthSchema,
  namespace: z.string()
    .describe("CloudWatch namespace to list metrics for")
    .optional(),
  metricName: z.string()
    .describe("Filter by metric name")
    .optional(),
});

/**
 * Schema for listing dimension values
 */
export const cwListDimensionValuesSchema = z.object({
  ...awsAuthSchema,
  namespace: z.string()
    .describe("CloudWatch namespace"),
  metricName: z.string()
    .describe("Metric name"),
  dimensionName: z.string()
    .describe("Dimension name to get values for"),
});

/**
 * Schema for describing alarms
 */
export const cwDescribeAlarmsSchema = z.object({
  ...awsAuthSchema,
  alarmNames: z.array(z.string())
    .describe("Specific alarm names to describe")
    .optional(),
  alarmNamePrefix: z.string()
    .describe("Prefix to filter alarms by name")
    .optional(),
  stateValue: z.enum(["OK", "ALARM", "INSUFFICIENT_DATA"])
    .describe("Filter by alarm state")
    .optional(),
});

// Create a schema object for type inference
const awsAuthSchemaObj = z.object(awsAuthSchema);

export type AwsAuthConfig = z.infer<typeof awsAuthSchemaObj>;
export type CwQueryMetricParams = z.infer<typeof cwQueryMetricSchema>;
export type CwListMetricsParams = z.infer<typeof cwListMetricsSchema>;
export type CwListDimensionValuesParams = z.infer<typeof cwListDimensionValuesSchema>;
export type CwDescribeAlarmsParams = z.infer<typeof cwDescribeAlarmsSchema>;


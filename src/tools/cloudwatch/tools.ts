/**
 * AWS CloudWatch Tools (Direct)
 * 
 * MCP tools for querying AWS CloudWatch directly using the AWS SDK
 */

import { z } from "zod";
import { createDirectCloudWatchClient, CloudWatchApiError } from "./client.js";
import {
  cwQueryMetricSchema,
  cwListNamespacesSchema,
  cwListMetricsSchema,
  cwListDimensionValuesSchema,
  cwDescribeAlarmsSchema,
} from "./schema.js";

/**
 * Health Check Tool
 */
export const awsCwHealthCheckTool = {
  name: "aws_cloudwatch_health_check",
  description: "Test connectivity to AWS CloudWatch. Verifies that the provided credentials (or default credential chain) can access CloudWatch in the specified region.",
  parameters: z.object({
    region: z.string()
      .describe("AWS region to check connectivity for")
      .optional(),
  }),
  execute: async (args: { region?: string }) => {
    try {
      const client = createDirectCloudWatchClient({ region: args.region });
      const result = await client.healthCheck();

      return JSON.stringify({
        status: result.healthy ? "healthy" : "unhealthy",
        region: result.region,
        error: result.error,
      }, null, 2);
    } catch (error) {
      if (error instanceof CloudWatchApiError) {
        throw new Error(`Health check failed: ${error.message}`);
      }
      throw error;
    }
  },
};

/**
 * Query Metric Tool
 */
export const awsCwQueryMetricTool = {
  name: "aws_cloudwatch_query_metric",
  description: "Query CloudWatch metric data directly from AWS. Returns time series data for a specific metric with configurable time range and statistics.",
  parameters: cwQueryMetricSchema,
  execute: async (args: z.infer<typeof cwQueryMetricSchema>) => {
    try {
      const client = createDirectCloudWatchClient({ region: args.region });

      const result = await client.getMetricData({
        namespace: args.namespace,
        metricName: args.metricName,
        dimensions: args.dimensions,
        statistic: args.statistic,
        period: args.period,
        startTime: args.startTime,
        endTime: args.endTime,
      });

      return JSON.stringify({
        label: result.label,
        datapoints: result.timestamps.map((ts, i) => ({
          timestamp: ts.toISOString(),
          value: result.values[i],
        })),
        count: result.timestamps.length,
        statistic: args.statistic,
        period: args.period,
      }, null, 2);
    } catch (error) {
      if (error instanceof CloudWatchApiError) {
        throw new Error(`Failed to query metric: ${error.message}`);
      }
      throw error;
    }
  },
};

/**
 * List Namespaces Tool
 */
export const awsCwListNamespacesTool = {
  name: "aws_cloudwatch_list_namespaces",
  description: "List all available CloudWatch namespaces in your AWS account. Namespaces group related metrics (e.g., AWS/EC2, AWS/Lambda, AWS/RDS).",
  parameters: cwListNamespacesSchema,
  execute: async (args: z.infer<typeof cwListNamespacesSchema>) => {
    try {
      const client = createDirectCloudWatchClient({ region: args.region });

      const namespaces = await client.listNamespaces();

      return JSON.stringify({
        namespaces,
        count: namespaces.length,
      }, null, 2);
    } catch (error) {
      if (error instanceof CloudWatchApiError) {
        throw new Error(`Failed to list namespaces: ${error.message}`);
      }
      throw error;
    }
  },
};

/**
 * List Metrics Tool
 */
export const awsCwListMetricsTool = {
  name: "aws_cloudwatch_list_metrics",
  description: "List CloudWatch metrics, optionally filtered by namespace or metric name. Returns metric names and their available dimensions.",
  parameters: cwListMetricsSchema,
  execute: async (args: z.infer<typeof cwListMetricsSchema>) => {
    try {
      const client = createDirectCloudWatchClient({ region: args.region });

      const metrics = await client.listMetrics({
        namespace: args.namespace,
        metricName: args.metricName,
      });

      return JSON.stringify({
        metrics,
        count: metrics.length,
        truncated: metrics.length >= 500,
      }, null, 2);
    } catch (error) {
      if (error instanceof CloudWatchApiError) {
        throw new Error(`Failed to list metrics: ${error.message}`);
      }
      throw error;
    }
  },
};

/**
 * List Dimension Values Tool
 */
export const awsCwListDimensionValuesTool = {
  name: "aws_cloudwatch_list_dimension_values",
  description: "List all unique values for a specific dimension of a CloudWatch metric. Useful for discovering available resources (e.g., all InstanceIds for EC2 CPUUtilization).",
  parameters: cwListDimensionValuesSchema,
  execute: async (args: z.infer<typeof cwListDimensionValuesSchema>) => {
    try {
      const client = createDirectCloudWatchClient({ region: args.region });

      const values = await client.getDimensionValues({
        namespace: args.namespace,
        metricName: args.metricName,
        dimensionName: args.dimensionName,
      });

      return JSON.stringify({
        dimensionName: args.dimensionName,
        values,
        count: values.length,
        truncated: values.length >= 500,
      }, null, 2);
    } catch (error) {
      if (error instanceof CloudWatchApiError) {
        throw new Error(`Failed to list dimension values: ${error.message}`);
      }
      throw error;
    }
  },
};

/**
 * Describe Alarms Tool
 */
export const awsCwDescribeAlarmsTool = {
  name: "aws_cloudwatch_describe_alarms",
  description: "Describe CloudWatch alarms. Can filter by alarm names, name prefix, or alarm state (OK, ALARM, INSUFFICIENT_DATA).",
  parameters: cwDescribeAlarmsSchema,
  execute: async (args: z.infer<typeof cwDescribeAlarmsSchema>) => {
    try {
      const client = createDirectCloudWatchClient({ region: args.region });

      const alarms = await client.describeAlarms({
        alarmNames: args.alarmNames,
        alarmNamePrefix: args.alarmNamePrefix,
        stateValue: args.stateValue,
      });

      return JSON.stringify({
        alarms,
        count: alarms.length,
      }, null, 2);
    } catch (error) {
      if (error instanceof CloudWatchApiError) {
        throw new Error(`Failed to describe alarms: ${error.message}`);
      }
      throw error;
    }
  },
};

/**
 * All AWS CloudWatch tools exported as an array
 */
export const awsCloudwatchTools = [
  awsCwHealthCheckTool,
  awsCwQueryMetricTool,
  awsCwListNamespacesTool,
  awsCwListMetricsTool,
  awsCwListDimensionValuesTool,
  awsCwDescribeAlarmsTool,
];


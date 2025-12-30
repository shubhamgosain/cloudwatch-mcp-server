/**
 * Direct AWS CloudWatch Client
 * 
 * Provides direct access to AWS CloudWatch APIs using the AWS SDK
 */

import {
  CloudWatchClient,
  GetMetricDataCommand,
  ListMetricsCommand,
  DescribeAlarmsCommand,
  Dimension,
  MetricDataQuery,
} from "@aws-sdk/client-cloudwatch";

import { logger } from "../../lib/logging.js";
import { AWS_CLOUDWATCH_CONFIG, AwsAuthConfig } from "./schema.js";

/**
 * Custom error for CloudWatch API errors
 */
export class CloudWatchApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = "CloudWatchApiError";
  }
}

/**
 * Parse relative time strings like "now-1h" to Date
 */
function parseTime(timeStr: string): Date {
  if (timeStr === "now") {
    return new Date();
  }
  
  const relativeMatch = timeStr.match(/^now-(\d+)([smhd])$/);
  if (relativeMatch) {
    const value = parseInt(relativeMatch[1], 10);
    const unit = relativeMatch[2];
    const now = new Date();
    
    switch (unit) {
      case "s":
        return new Date(now.getTime() - value * 1000);
      case "m":
        return new Date(now.getTime() - value * 60 * 1000);
      case "h":
        return new Date(now.getTime() - value * 60 * 60 * 1000);
      case "d":
        return new Date(now.getTime() - value * 24 * 60 * 60 * 1000);
    }
  }
  
  // Try parsing as ISO 8601 or Unix timestamp
  const date = new Date(timeStr);
  if (isNaN(date.getTime())) {
    throw new CloudWatchApiError(`Invalid time format: ${timeStr}`);
  }
  return date;
}

/**
 * Direct AWS CloudWatch Client
 * 
 * Authentication uses AWS default credential chain:
 * - IAM role (ECS, EC2, Lambda)
 * - Environment variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
 * - ~/.aws/credentials file
 */
export class DirectCloudWatchClient {
  private client: CloudWatchClient;
  private region: string;

  constructor(config: AwsAuthConfig = {}) {
    this.region = config.region || AWS_CLOUDWATCH_CONFIG.region;

    // Uses default credential chain (IAM role, env vars, ~/.aws/credentials)
    this.client = new CloudWatchClient({
      region: this.region,
    });

    logger.debug("CloudWatch client initialized", { region: this.region });
  }

  /**
   * Query CloudWatch metrics
   */
  async getMetricData(params: {
    namespace: string;
    metricName: string;
    dimensions?: Record<string, string>;
    statistic?: string;
    period?: number;
    startTime?: string;
    endTime?: string;
  }): Promise<{ timestamps: Date[]; values: number[]; label: string }> {
    const startTime = parseTime(params.startTime || "now-1h");
    const endTime = parseTime(params.endTime || "now");
    const period = params.period || 300;
    const statistic = params.statistic || "Average";

    // Convert dimensions to AWS format
    const dimensions: Dimension[] = params.dimensions
      ? Object.entries(params.dimensions).map(([Name, Value]) => ({ Name, Value }))
      : [];

    const query: MetricDataQuery = {
      Id: "m1",
      MetricStat: {
        Metric: {
          Namespace: params.namespace,
          MetricName: params.metricName,
          Dimensions: dimensions.length > 0 ? dimensions : undefined,
        },
        Period: period,
        Stat: statistic,
      },
      ReturnData: true,
    };

    try {
      const command = new GetMetricDataCommand({
        StartTime: startTime,
        EndTime: endTime,
        MetricDataQueries: [query],
      });

      logger.debug("CloudWatch GetMetricData", {
        namespace: params.namespace,
        metricName: params.metricName,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      });

      const response = await this.client.send(command);

      if (!response.MetricDataResults || response.MetricDataResults.length === 0) {
        return { timestamps: [], values: [], label: params.metricName };
      }

      const result = response.MetricDataResults[0];
      return {
        timestamps: result.Timestamps || [],
        values: result.Values || [],
        label: result.Label || params.metricName,
      };
    } catch (error: unknown) {
      const err = error as Error & { name?: string; $metadata?: { httpStatusCode?: number } };
      throw new CloudWatchApiError(
        err.message || "Failed to get metric data",
        err.name,
        err.$metadata?.httpStatusCode
      );
    }
  }

  /**
   * List all available namespaces
   */
  async listNamespaces(): Promise<string[]> {
    try {
      const namespaces = new Set<string>();
      let nextToken: string | undefined;

      do {
        const command = new ListMetricsCommand({
          NextToken: nextToken,
        });

        const response = await this.client.send(command);
        
        for (const metric of response.Metrics || []) {
          if (metric.Namespace) {
            namespaces.add(metric.Namespace);
          }
        }

        nextToken = response.NextToken;
      } while (nextToken);

      return Array.from(namespaces).sort();
    } catch (error: unknown) {
      const err = error as Error & { name?: string; $metadata?: { httpStatusCode?: number } };
      throw new CloudWatchApiError(
        err.message || "Failed to list namespaces",
        err.name,
        err.$metadata?.httpStatusCode
      );
    }
  }

  /**
   * List metrics, optionally filtered by namespace
   */
  async listMetrics(params?: {
    namespace?: string;
    metricName?: string;
  }): Promise<{ namespace: string; metricName: string; dimensions: string[] }[]> {
    try {
      const metrics: { namespace: string; metricName: string; dimensions: string[] }[] = [];
      let nextToken: string | undefined;

      do {
        const command = new ListMetricsCommand({
          Namespace: params?.namespace,
          MetricName: params?.metricName,
          NextToken: nextToken,
        });

        const response = await this.client.send(command);

        for (const metric of response.Metrics || []) {
          metrics.push({
            namespace: metric.Namespace || "",
            metricName: metric.MetricName || "",
            dimensions: (metric.Dimensions || []).map((d) => d.Name || ""),
          });
        }

        nextToken = response.NextToken;
      } while (nextToken && metrics.length < 500); // Limit to 500 for safety

      return metrics;
    } catch (error: unknown) {
      const err = error as Error & { name?: string; $metadata?: { httpStatusCode?: number } };
      throw new CloudWatchApiError(
        err.message || "Failed to list metrics",
        err.name,
        err.$metadata?.httpStatusCode
      );
    }
  }

  /**
   * Get unique dimension values for a metric
   */
  async getDimensionValues(params: {
    namespace: string;
    metricName: string;
    dimensionName: string;
  }): Promise<string[]> {
    try {
      const values = new Set<string>();
      let nextToken: string | undefined;

      do {
        const command = new ListMetricsCommand({
          Namespace: params.namespace,
          MetricName: params.metricName,
          NextToken: nextToken,
        });

        const response = await this.client.send(command);

        for (const metric of response.Metrics || []) {
          for (const dim of metric.Dimensions || []) {
            if (dim.Name === params.dimensionName && dim.Value) {
              values.add(dim.Value);
            }
          }
        }

        nextToken = response.NextToken;
      } while (nextToken && values.size < 500); // Limit for safety

      return Array.from(values).sort();
    } catch (error: unknown) {
      const err = error as Error & { name?: string; $metadata?: { httpStatusCode?: number } };
      throw new CloudWatchApiError(
        err.message || "Failed to get dimension values",
        err.name,
        err.$metadata?.httpStatusCode
      );
    }
  }

  /**
   * Describe CloudWatch alarms
   */
  async describeAlarms(params?: {
    alarmNames?: string[];
    alarmNamePrefix?: string;
    stateValue?: "OK" | "ALARM" | "INSUFFICIENT_DATA";
  }): Promise<{
    alarmName: string;
    state: string;
    metricName: string;
    namespace: string;
    threshold: number;
    comparisonOperator: string;
  }[]> {
    try {
      const alarms: {
        alarmName: string;
        state: string;
        metricName: string;
        namespace: string;
        threshold: number;
        comparisonOperator: string;
      }[] = [];
      let nextToken: string | undefined;

      do {
        const command = new DescribeAlarmsCommand({
          AlarmNames: params?.alarmNames,
          AlarmNamePrefix: params?.alarmNamePrefix,
          StateValue: params?.stateValue,
          NextToken: nextToken,
        });

        const response = await this.client.send(command);

        for (const alarm of response.MetricAlarms || []) {
          alarms.push({
            alarmName: alarm.AlarmName || "",
            state: alarm.StateValue || "",
            metricName: alarm.MetricName || "",
            namespace: alarm.Namespace || "",
            threshold: alarm.Threshold || 0,
            comparisonOperator: alarm.ComparisonOperator || "",
          });
        }

        nextToken = response.NextToken;
      } while (nextToken);

      return alarms;
    } catch (error: unknown) {
      const err = error as Error & { name?: string; $metadata?: { httpStatusCode?: number } };
      throw new CloudWatchApiError(
        err.message || "Failed to describe alarms",
        err.name,
        err.$metadata?.httpStatusCode
      );
    }
  }

  /**
   * Health check - verify connectivity
   */
  async healthCheck(): Promise<{ healthy: boolean; region: string; error?: string }> {
    try {
      // Simple operation to verify connectivity
      const command = new ListMetricsCommand({ Namespace: "AWS/EC2" });
      await this.client.send(command);
      
      return { healthy: true, region: this.region };
    } catch (error: unknown) {
      const err = error as Error;
      return { healthy: false, region: this.region, error: err.message };
    }
  }
}

/**
 * Create a CloudWatch client from auth config
 */
export function createDirectCloudWatchClient(config: AwsAuthConfig = {}): DirectCloudWatchClient {
  return new DirectCloudWatchClient(config);
}


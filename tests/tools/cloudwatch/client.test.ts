/**
 * Unit tests for CloudWatch client
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import {
  CloudWatchClient,
  GetMetricDataCommand,
  ListMetricsCommand,
  DescribeAlarmsCommand,
} from '@aws-sdk/client-cloudwatch';
import { DirectCloudWatchClient, CloudWatchApiError, createDirectCloudWatchClient } from '../../../src/tools/cloudwatch/client.js';

// Mock the AWS SDK
jest.mock('@aws-sdk/client-cloudwatch');

describe('DirectCloudWatchClient', () => {
  let mockSend: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSend = jest.fn();
    CloudWatchClient.prototype.send = mockSend;
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('createDirectCloudWatchClient', () => {
    it('should create client instance', () => {
      const client = createDirectCloudWatchClient();
      expect(client).toBeInstanceOf(DirectCloudWatchClient);
    });

    it('should create client with region config', () => {
      const client = createDirectCloudWatchClient({ region: 'eu-west-1' });
      expect(client).toBeInstanceOf(DirectCloudWatchClient);
    });
  });

  describe('healthCheck', () => {
    it('should return healthy when API call succeeds', async () => {
      mockSend.mockResolvedValueOnce({ Metrics: [] });

      const client = new DirectCloudWatchClient({ region: 'us-east-1' });
      const result = await client.healthCheck();

      expect(result.healthy).toBe(true);
      expect(result.region).toBe('us-east-1');
      expect(result.error).toBeUndefined();
    });

    it('should return unhealthy when API call fails', async () => {
      mockSend.mockRejectedValueOnce(new Error('Access Denied'));

      const client = new DirectCloudWatchClient({ region: 'us-east-1' });
      const result = await client.healthCheck();

      expect(result.healthy).toBe(false);
      expect(result.region).toBe('us-east-1');
      expect(result.error).toBe('Access Denied');
    });
  });

  describe('getMetricData', () => {
    it('should return metric data successfully', async () => {
      const mockResponse = {
        MetricDataResults: [
          {
            Id: 'm1',
            Label: 'CPUUtilization',
            Timestamps: [new Date('2024-01-01T00:00:00Z'), new Date('2024-01-01T00:05:00Z')],
            Values: [25.5, 30.2],
          },
        ],
      };
      mockSend.mockResolvedValueOnce(mockResponse);

      const client = new DirectCloudWatchClient();
      const result = await client.getMetricData({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
      });

      expect(result.label).toBe('CPUUtilization');
      expect(result.timestamps).toHaveLength(2);
      expect(result.values).toEqual([25.5, 30.2]);
    });

    it('should handle dimensions correctly', async () => {
      mockSend.mockResolvedValueOnce({
        MetricDataResults: [{ Timestamps: [], Values: [], Label: 'test' }],
      });

      const client = new DirectCloudWatchClient();
      await client.getMetricData({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensions: { InstanceId: 'i-12345' },
      });

      expect(mockSend).toHaveBeenCalled();
      const call = mockSend.mock.calls[0][0];
      expect(call.input.MetricDataQueries[0].MetricStat.Metric.Dimensions).toEqual([
        { Name: 'InstanceId', Value: 'i-12345' },
      ]);
    });

    it('should return empty arrays when no results', async () => {
      mockSend.mockResolvedValueOnce({ MetricDataResults: [] });

      const client = new DirectCloudWatchClient();
      const result = await client.getMetricData({
        namespace: 'AWS/EC2',
        metricName: 'NonExistentMetric',
      });

      expect(result.timestamps).toEqual([]);
      expect(result.values).toEqual([]);
    });

    it('should throw CloudWatchApiError on failure', async () => {
      const error = new Error('Metric not found');
      (error as any).name = 'ResourceNotFoundException';
      (error as any).$metadata = { httpStatusCode: 404 };
      mockSend.mockRejectedValueOnce(error);

      const client = new DirectCloudWatchClient();

      await expect(
        client.getMetricData({
          namespace: 'AWS/EC2',
          metricName: 'CPUUtilization',
        })
      ).rejects.toThrow(CloudWatchApiError);
    });

    it('should parse relative time strings', async () => {
      mockSend.mockResolvedValueOnce({
        MetricDataResults: [{ Timestamps: [], Values: [], Label: 'test' }],
      });

      const client = new DirectCloudWatchClient();
      await client.getMetricData({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        startTime: 'now-2h',
        endTime: 'now',
      });

      expect(mockSend).toHaveBeenCalled();
      const call = mockSend.mock.calls[0][0];
      expect(call.input.StartTime).toBeInstanceOf(Date);
      expect(call.input.EndTime).toBeInstanceOf(Date);
    });

    it('should use default statistic and period', async () => {
      mockSend.mockResolvedValueOnce({
        MetricDataResults: [{ Timestamps: [], Values: [], Label: 'test' }],
      });

      const client = new DirectCloudWatchClient();
      await client.getMetricData({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
      });

      const call = mockSend.mock.calls[0][0];
      expect(call.input.MetricDataQueries[0].MetricStat.Stat).toBe('Average');
      expect(call.input.MetricDataQueries[0].MetricStat.Period).toBe(300);
    });
  });

  describe('listNamespaces', () => {
    it('should return unique namespaces', async () => {
      mockSend.mockResolvedValueOnce({
        Metrics: [
          { Namespace: 'AWS/EC2' },
          { Namespace: 'AWS/Lambda' },
          { Namespace: 'AWS/EC2' }, // duplicate
        ],
      });

      const client = new DirectCloudWatchClient();
      const result = await client.listNamespaces();

      expect(result).toEqual(['AWS/EC2', 'AWS/Lambda']);
    });

    it('should handle pagination', async () => {
      mockSend
        .mockResolvedValueOnce({
          Metrics: [{ Namespace: 'AWS/EC2' }],
          NextToken: 'token1',
        })
        .mockResolvedValueOnce({
          Metrics: [{ Namespace: 'AWS/Lambda' }],
        });

      const client = new DirectCloudWatchClient();
      const result = await client.listNamespaces();

      expect(result).toEqual(['AWS/EC2', 'AWS/Lambda']);
      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('should return sorted namespaces', async () => {
      mockSend.mockResolvedValueOnce({
        Metrics: [
          { Namespace: 'AWS/RDS' },
          { Namespace: 'AWS/EC2' },
          { Namespace: 'AWS/Lambda' },
        ],
      });

      const client = new DirectCloudWatchClient();
      const result = await client.listNamespaces();

      expect(result).toEqual(['AWS/EC2', 'AWS/Lambda', 'AWS/RDS']);
    });

    it('should throw CloudWatchApiError on failure', async () => {
      mockSend.mockRejectedValueOnce(new Error('Access Denied'));

      const client = new DirectCloudWatchClient();

      await expect(client.listNamespaces()).rejects.toThrow(CloudWatchApiError);
    });
  });

  describe('listMetrics', () => {
    it('should return metrics list', async () => {
      mockSend.mockResolvedValueOnce({
        Metrics: [
          {
            Namespace: 'AWS/EC2',
            MetricName: 'CPUUtilization',
            Dimensions: [{ Name: 'InstanceId' }],
          },
          {
            Namespace: 'AWS/EC2',
            MetricName: 'NetworkIn',
            Dimensions: [{ Name: 'InstanceId' }],
          },
        ],
      });

      const client = new DirectCloudWatchClient();
      const result = await client.listMetrics({ namespace: 'AWS/EC2' });

      expect(result).toHaveLength(2);
      expect(result[0].namespace).toBe('AWS/EC2');
      expect(result[0].metricName).toBe('CPUUtilization');
      expect(result[0].dimensions).toEqual(['InstanceId']);
    });

    it('should filter by namespace', async () => {
      mockSend.mockResolvedValueOnce({ Metrics: [] });

      const client = new DirectCloudWatchClient();
      await client.listMetrics({ namespace: 'AWS/Lambda' });

      const call = mockSend.mock.calls[0][0];
      expect(call.input.Namespace).toBe('AWS/Lambda');
    });

    it('should handle empty metrics', async () => {
      mockSend.mockResolvedValueOnce({ Metrics: [] });

      const client = new DirectCloudWatchClient();
      const result = await client.listMetrics();

      expect(result).toEqual([]);
    });
  });

  describe('getDimensionValues', () => {
    it('should return unique dimension values', async () => {
      mockSend.mockResolvedValueOnce({
        Metrics: [
          { Dimensions: [{ Name: 'InstanceId', Value: 'i-111' }] },
          { Dimensions: [{ Name: 'InstanceId', Value: 'i-222' }] },
          { Dimensions: [{ Name: 'InstanceId', Value: 'i-111' }] }, // duplicate
        ],
      });

      const client = new DirectCloudWatchClient();
      const result = await client.getDimensionValues({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensionName: 'InstanceId',
      });

      expect(result).toEqual(['i-111', 'i-222']);
    });

    it('should return sorted values', async () => {
      mockSend.mockResolvedValueOnce({
        Metrics: [
          { Dimensions: [{ Name: 'InstanceId', Value: 'i-333' }] },
          { Dimensions: [{ Name: 'InstanceId', Value: 'i-111' }] },
          { Dimensions: [{ Name: 'InstanceId', Value: 'i-222' }] },
        ],
      });

      const client = new DirectCloudWatchClient();
      const result = await client.getDimensionValues({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensionName: 'InstanceId',
      });

      expect(result).toEqual(['i-111', 'i-222', 'i-333']);
    });

    it('should ignore other dimensions', async () => {
      mockSend.mockResolvedValueOnce({
        Metrics: [
          { Dimensions: [{ Name: 'InstanceId', Value: 'i-111' }, { Name: 'Other', Value: 'x' }] },
        ],
      });

      const client = new DirectCloudWatchClient();
      const result = await client.getDimensionValues({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensionName: 'InstanceId',
      });

      expect(result).toEqual(['i-111']);
    });
  });

  describe('describeAlarms', () => {
    it('should return alarm list', async () => {
      mockSend.mockResolvedValueOnce({
        MetricAlarms: [
          {
            AlarmName: 'HighCPU',
            StateValue: 'ALARM',
            MetricName: 'CPUUtilization',
            Namespace: 'AWS/EC2',
            Threshold: 80,
            ComparisonOperator: 'GreaterThanThreshold',
          },
        ],
      });

      const client = new DirectCloudWatchClient();
      const result = await client.describeAlarms();

      expect(result).toHaveLength(1);
      expect(result[0].alarmName).toBe('HighCPU');
      expect(result[0].state).toBe('ALARM');
      expect(result[0].threshold).toBe(80);
    });

    it('should filter by state', async () => {
      mockSend.mockResolvedValueOnce({ MetricAlarms: [] });

      const client = new DirectCloudWatchClient();
      await client.describeAlarms({ stateValue: 'ALARM' });

      const call = mockSend.mock.calls[0][0];
      expect(call.input.StateValue).toBe('ALARM');
    });

    it('should filter by alarm names', async () => {
      mockSend.mockResolvedValueOnce({ MetricAlarms: [] });

      const client = new DirectCloudWatchClient();
      await client.describeAlarms({ alarmNames: ['alarm1', 'alarm2'] });

      const call = mockSend.mock.calls[0][0];
      expect(call.input.AlarmNames).toEqual(['alarm1', 'alarm2']);
    });

    it('should filter by alarm name prefix', async () => {
      mockSend.mockResolvedValueOnce({ MetricAlarms: [] });

      const client = new DirectCloudWatchClient();
      await client.describeAlarms({ alarmNamePrefix: 'prod-' });

      const call = mockSend.mock.calls[0][0];
      expect(call.input.AlarmNamePrefix).toBe('prod-');
    });

    it('should handle pagination', async () => {
      mockSend
        .mockResolvedValueOnce({
          MetricAlarms: [{ AlarmName: 'alarm1', StateValue: 'OK' }],
          NextToken: 'token1',
        })
        .mockResolvedValueOnce({
          MetricAlarms: [{ AlarmName: 'alarm2', StateValue: 'OK' }],
        });

      const client = new DirectCloudWatchClient();
      const result = await client.describeAlarms();

      expect(result).toHaveLength(2);
      expect(mockSend).toHaveBeenCalledTimes(2);
    });
  });
});

describe('CloudWatchApiError', () => {
  it('should create error with message', () => {
    const error = new CloudWatchApiError('Test error');
    expect(error.message).toBe('Test error');
    expect(error.name).toBe('CloudWatchApiError');
  });

  it('should include code and status', () => {
    const error = new CloudWatchApiError('Not found', 'ResourceNotFoundException', 404);
    expect(error.code).toBe('ResourceNotFoundException');
    expect(error.statusCode).toBe(404);
  });

  it('should be instanceof Error', () => {
    const error = new CloudWatchApiError('Test');
    expect(error).toBeInstanceOf(Error);
  });
});

/**
 * Unit tests for CloudWatch schemas
 */

import {
  cwQueryMetricSchema,
  cwListNamespacesSchema,
  cwListMetricsSchema,
  cwListDimensionValuesSchema,
  cwDescribeAlarmsSchema,
  AWS_CLOUDWATCH_CONFIG,
} from '../../../src/tools/cloudwatch/schema.js';

describe('CloudWatch Schemas', () => {
  describe('AWS_CLOUDWATCH_CONFIG', () => {
    it('should have default region', () => {
      expect(AWS_CLOUDWATCH_CONFIG.region).toBeDefined();
      expect(typeof AWS_CLOUDWATCH_CONFIG.region).toBe('string');
    });
  });

  describe('cwQueryMetricSchema', () => {
    it('should validate valid query metric params', () => {
      const validParams = {
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
      };

      const result = cwQueryMetricSchema.safeParse(validParams);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.namespace).toBe('AWS/EC2');
        expect(result.data.metricName).toBe('CPUUtilization');
        // Check defaults
        expect(result.data.statistic).toBe('Average');
        expect(result.data.period).toBe(300);
        expect(result.data.startTime).toBe('now-1h');
        expect(result.data.endTime).toBe('now');
      }
    });

    it('should validate with all optional params', () => {
      const fullParams = {
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensions: { InstanceId: 'i-1234567890abcdef0' },
        statistic: 'Maximum' as const,
        period: 60,
        startTime: 'now-2h',
        endTime: 'now',
        region: 'eu-west-1',
      };

      const result = cwQueryMetricSchema.safeParse(fullParams);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.dimensions).toEqual({ InstanceId: 'i-1234567890abcdef0' });
        expect(result.data.statistic).toBe('Maximum');
        expect(result.data.period).toBe(60);
        expect(result.data.region).toBe('eu-west-1');
      }
    });

    it('should reject missing required namespace', () => {
      const invalidParams = {
        metricName: 'CPUUtilization',
      };

      const result = cwQueryMetricSchema.safeParse(invalidParams);
      expect(result.success).toBe(false);
    });

    it('should reject missing required metricName', () => {
      const invalidParams = {
        namespace: 'AWS/EC2',
      };

      const result = cwQueryMetricSchema.safeParse(invalidParams);
      expect(result.success).toBe(false);
    });

    it('should reject invalid statistic', () => {
      const invalidParams = {
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        statistic: 'InvalidStatistic',
      };

      const result = cwQueryMetricSchema.safeParse(invalidParams);
      expect(result.success).toBe(false);
    });

    it('should validate all valid statistics', () => {
      const statistics = ['Average', 'Sum', 'Minimum', 'Maximum', 'SampleCount'] as const;

      for (const statistic of statistics) {
        const params = {
          namespace: 'AWS/EC2',
          metricName: 'CPUUtilization',
          statistic,
        };

        const result = cwQueryMetricSchema.safeParse(params);
        expect(result.success).toBe(true);
      }
    });
  });

  describe('cwListNamespacesSchema', () => {
    it('should validate empty params', () => {
      const result = cwListNamespacesSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should validate with region', () => {
      const result = cwListNamespacesSchema.safeParse({ region: 'us-west-2' });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.region).toBe('us-west-2');
      }
    });
  });

  describe('cwListMetricsSchema', () => {
    it('should validate empty params', () => {
      const result = cwListMetricsSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should validate with namespace filter', () => {
      const result = cwListMetricsSchema.safeParse({ namespace: 'AWS/Lambda' });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.namespace).toBe('AWS/Lambda');
      }
    });

    it('should validate with all filters', () => {
      const params = {
        namespace: 'AWS/Lambda',
        metricName: 'Duration',
        region: 'ap-southeast-1',
      };

      const result = cwListMetricsSchema.safeParse(params);
      expect(result.success).toBe(true);
    });
  });

  describe('cwListDimensionValuesSchema', () => {
    it('should validate valid params', () => {
      const params = {
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensionName: 'InstanceId',
      };

      const result = cwListDimensionValuesSchema.safeParse(params);
      expect(result.success).toBe(true);
    });

    it('should reject missing namespace', () => {
      const params = {
        metricName: 'CPUUtilization',
        dimensionName: 'InstanceId',
      };

      const result = cwListDimensionValuesSchema.safeParse(params);
      expect(result.success).toBe(false);
    });

    it('should reject missing metricName', () => {
      const params = {
        namespace: 'AWS/EC2',
        dimensionName: 'InstanceId',
      };

      const result = cwListDimensionValuesSchema.safeParse(params);
      expect(result.success).toBe(false);
    });

    it('should reject missing dimensionName', () => {
      const params = {
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
      };

      const result = cwListDimensionValuesSchema.safeParse(params);
      expect(result.success).toBe(false);
    });
  });

  describe('cwDescribeAlarmsSchema', () => {
    it('should validate empty params', () => {
      const result = cwDescribeAlarmsSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should validate with alarm names', () => {
      const params = {
        alarmNames: ['alarm-1', 'alarm-2'],
      };

      const result = cwDescribeAlarmsSchema.safeParse(params);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.alarmNames).toEqual(['alarm-1', 'alarm-2']);
      }
    });

    it('should validate with alarm name prefix', () => {
      const params = {
        alarmNamePrefix: 'production-',
      };

      const result = cwDescribeAlarmsSchema.safeParse(params);
      expect(result.success).toBe(true);
    });

    it('should validate all state values', () => {
      const states = ['OK', 'ALARM', 'INSUFFICIENT_DATA'] as const;

      for (const stateValue of states) {
        const result = cwDescribeAlarmsSchema.safeParse({ stateValue });
        expect(result.success).toBe(true);
      }
    });

    it('should reject invalid state value', () => {
      const result = cwDescribeAlarmsSchema.safeParse({ stateValue: 'INVALID' });
      expect(result.success).toBe(false);
    });
  });
});


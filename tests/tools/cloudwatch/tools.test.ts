/**
 * Unit tests for CloudWatch MCP tools
 * 
 * These tests validate tool structure and basic functionality.
 * Integration tests with AWS should be run separately.
 */

import { describe, it, expect } from '@jest/globals';
import {
  awsCwHealthCheckTool,
  awsCwQueryMetricTool,
  awsCwListNamespacesTool,
  awsCwListMetricsTool,
  awsCwListDimensionValuesTool,
  awsCwDescribeAlarmsTool,
  awsCloudwatchTools,
} from '../../../src/tools/cloudwatch/tools.js';

describe('CloudWatch MCP Tools - Structure', () => {
  describe('awsCloudwatchTools array', () => {
    it('should contain all 6 tools', () => {
      expect(awsCloudwatchTools).toHaveLength(6);
    });

    it('should contain tools with correct names', () => {
      const toolNames = awsCloudwatchTools.map(t => t.name);
      expect(toolNames).toContain('aws_cloudwatch_health_check');
      expect(toolNames).toContain('aws_cloudwatch_query_metric');
      expect(toolNames).toContain('aws_cloudwatch_list_namespaces');
      expect(toolNames).toContain('aws_cloudwatch_list_metrics');
      expect(toolNames).toContain('aws_cloudwatch_list_dimension_values');
      expect(toolNames).toContain('aws_cloudwatch_describe_alarms');
    });

    it('should have descriptions for all tools', () => {
      for (const tool of awsCloudwatchTools) {
        expect(tool.description).toBeDefined();
        expect(tool.description.length).toBeGreaterThan(10);
      }
    });

    it('should have parameters schema for all tools', () => {
      for (const tool of awsCloudwatchTools) {
        expect(tool.parameters).toBeDefined();
        expect(tool.parameters._def).toBeDefined(); // Zod schema
      }
    });

    it('should have execute function for all tools', () => {
      for (const tool of awsCloudwatchTools) {
        expect(typeof tool.execute).toBe('function');
      }
    });
  });

  describe('awsCwHealthCheckTool', () => {
    it('should have correct name', () => {
      expect(awsCwHealthCheckTool.name).toBe('aws_cloudwatch_health_check');
    });

    it('should have description containing connectivity', () => {
      expect(awsCwHealthCheckTool.description.toLowerCase()).toContain('connectivity');
    });

    it('should have optional region parameter', () => {
      const schema = awsCwHealthCheckTool.parameters;
      const result = schema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should accept region parameter', () => {
      const schema = awsCwHealthCheckTool.parameters;
      const result = schema.safeParse({ region: 'us-west-2' });
      expect(result.success).toBe(true);
    });
  });

  describe('awsCwQueryMetricTool', () => {
    it('should have correct name', () => {
      expect(awsCwQueryMetricTool.name).toBe('aws_cloudwatch_query_metric');
    });

    it('should have description about metrics', () => {
      expect(awsCwQueryMetricTool.description.toLowerCase()).toContain('metric');
    });

    it('should require namespace and metricName', () => {
      const schema = awsCwQueryMetricTool.parameters;
      
      // Missing both
      expect(schema.safeParse({}).success).toBe(false);
      
      // Missing metricName
      expect(schema.safeParse({ namespace: 'AWS/EC2' }).success).toBe(false);
      
      // Missing namespace
      expect(schema.safeParse({ metricName: 'CPUUtilization' }).success).toBe(false);
      
      // Both present
      expect(schema.safeParse({ 
        namespace: 'AWS/EC2', 
        metricName: 'CPUUtilization' 
      }).success).toBe(true);
    });

    it('should provide defaults for optional parameters', () => {
      const schema = awsCwQueryMetricTool.parameters;
      const result = schema.parse({ 
        namespace: 'AWS/EC2', 
        metricName: 'CPUUtilization' 
      });

      expect(result.statistic).toBe('Average');
      expect(result.period).toBe(300);
      expect(result.startTime).toBe('now-1h');
      expect(result.endTime).toBe('now');
    });
  });

  describe('awsCwListNamespacesTool', () => {
    it('should have correct name', () => {
      expect(awsCwListNamespacesTool.name).toBe('aws_cloudwatch_list_namespaces');
    });

    it('should have description about namespaces', () => {
      expect(awsCwListNamespacesTool.description.toLowerCase()).toContain('namespace');
    });

    it('should accept empty parameters', () => {
      const schema = awsCwListNamespacesTool.parameters;
      expect(schema.safeParse({}).success).toBe(true);
    });
  });

  describe('awsCwListMetricsTool', () => {
    it('should have correct name', () => {
      expect(awsCwListMetricsTool.name).toBe('aws_cloudwatch_list_metrics');
    });

    it('should have description about metrics', () => {
      expect(awsCwListMetricsTool.description.toLowerCase()).toContain('metric');
    });

    it('should have optional namespace filter', () => {
      const schema = awsCwListMetricsTool.parameters;
      expect(schema.safeParse({}).success).toBe(true);
      expect(schema.safeParse({ namespace: 'AWS/Lambda' }).success).toBe(true);
    });
  });

  describe('awsCwListDimensionValuesTool', () => {
    it('should have correct name', () => {
      expect(awsCwListDimensionValuesTool.name).toBe('aws_cloudwatch_list_dimension_values');
    });

    it('should have description about dimension values', () => {
      expect(awsCwListDimensionValuesTool.description.toLowerCase()).toContain('dimension');
    });

    it('should require namespace, metricName, and dimensionName', () => {
      const schema = awsCwListDimensionValuesTool.parameters;
      
      // Missing all
      expect(schema.safeParse({}).success).toBe(false);
      
      // Missing dimensionName
      expect(schema.safeParse({ 
        namespace: 'AWS/EC2', 
        metricName: 'CPUUtilization' 
      }).success).toBe(false);
      
      // All present
      expect(schema.safeParse({ 
        namespace: 'AWS/EC2', 
        metricName: 'CPUUtilization',
        dimensionName: 'InstanceId'
      }).success).toBe(true);
    });
  });

  describe('awsCwDescribeAlarmsTool', () => {
    it('should have correct name', () => {
      expect(awsCwDescribeAlarmsTool.name).toBe('aws_cloudwatch_describe_alarms');
    });

    it('should have description about alarms', () => {
      expect(awsCwDescribeAlarmsTool.description.toLowerCase()).toContain('alarm');
    });

    it('should accept empty parameters', () => {
      const schema = awsCwDescribeAlarmsTool.parameters;
      expect(schema.safeParse({}).success).toBe(true);
    });

    it('should accept alarm state filter', () => {
      const schema = awsCwDescribeAlarmsTool.parameters;
      expect(schema.safeParse({ stateValue: 'ALARM' }).success).toBe(true);
      expect(schema.safeParse({ stateValue: 'OK' }).success).toBe(true);
      expect(schema.safeParse({ stateValue: 'INSUFFICIENT_DATA' }).success).toBe(true);
    });

    it('should reject invalid alarm state', () => {
      const schema = awsCwDescribeAlarmsTool.parameters;
      expect(schema.safeParse({ stateValue: 'INVALID' }).success).toBe(false);
    });

    it('should accept alarm names array', () => {
      const schema = awsCwDescribeAlarmsTool.parameters;
      expect(schema.safeParse({ alarmNames: ['alarm1', 'alarm2'] }).success).toBe(true);
    });

    it('should accept alarm name prefix', () => {
      const schema = awsCwDescribeAlarmsTool.parameters;
      expect(schema.safeParse({ alarmNamePrefix: 'prod-' }).success).toBe(true);
    });
  });
});

describe('Tool naming conventions', () => {
  it('all tools should start with aws_cloudwatch_', () => {
    for (const tool of awsCloudwatchTools) {
      expect(tool.name).toMatch(/^aws_cloudwatch_/);
    }
  });

  it('all tool names should be lowercase with underscores', () => {
    for (const tool of awsCloudwatchTools) {
      expect(tool.name).toMatch(/^[a-z_]+$/);
    }
  });
});

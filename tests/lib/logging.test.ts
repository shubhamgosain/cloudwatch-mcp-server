/**
 * Unit tests for logging module
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { logger, setLoggingMode, getLogLevel, fastMcpLogger } from '../../src/lib/logging.js';

describe('Logging Module', () => {
  describe('logger', () => {
    it('should be defined', () => {
      expect(logger).toBeDefined();
    });

    it('should have standard log methods', () => {
      expect(typeof logger.info).toBe('function');
      expect(typeof logger.error).toBe('function');
      expect(typeof logger.warn).toBe('function');
      expect(typeof logger.debug).toBe('function');
    });
  });

  describe('getLogLevel', () => {
    it('should return a string', () => {
      const level = getLogLevel();
      expect(typeof level).toBe('string');
    });

    it('should return valid log level', () => {
      const level = getLogLevel();
      expect(['error', 'warn', 'info', 'debug']).toContain(level);
    });
  });

  describe('setLoggingMode', () => {
    it('should not throw in stdio mode', () => {
      expect(() => setLoggingMode(true)).not.toThrow();
    });

    it('should not throw in http mode', () => {
      expect(() => setLoggingMode(false)).not.toThrow();
    });
  });

  describe('fastMcpLogger', () => {
    it('should be defined', () => {
      expect(fastMcpLogger).toBeDefined();
    });

    it('should have all required methods', () => {
      expect(typeof fastMcpLogger.debug).toBe('function');
      expect(typeof fastMcpLogger.error).toBe('function');
      expect(typeof fastMcpLogger.info).toBe('function');
      expect(typeof fastMcpLogger.log).toBe('function');
      expect(typeof fastMcpLogger.warn).toBe('function');
    });

    it('should not throw when called', () => {
      expect(() => fastMcpLogger.info('test message')).not.toThrow();
      expect(() => fastMcpLogger.debug('debug message')).not.toThrow();
      expect(() => fastMcpLogger.warn('warning message')).not.toThrow();
      expect(() => fastMcpLogger.error('error message')).not.toThrow();
      expect(() => fastMcpLogger.log('log message')).not.toThrow();
    });

    it('should handle multiple arguments', () => {
      expect(() => fastMcpLogger.info('message', 'arg1', 'arg2')).not.toThrow();
    });

    it('should handle different types', () => {
      expect(() => fastMcpLogger.info('message', 123, { key: 'value' }, true)).not.toThrow();
    });
  });
});


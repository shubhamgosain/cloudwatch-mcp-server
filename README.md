# CloudWatch MCP Server

A [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server for AWS CloudWatch. Query metrics, list namespaces, describe alarms, and more directly from your AI assistant.

## Features

- **Query Metrics**: Get time-series metric data with configurable statistics and time ranges
- **List Namespaces**: Discover all CloudWatch namespaces in your AWS account
- **List Metrics**: Browse available metrics, optionally filtered by namespace
- **List Dimension Values**: Get unique values for metric dimensions (e.g., all EC2 instance IDs)
- **Describe Alarms**: View CloudWatch alarms with filtering by state or name
- **Health Check**: Verify AWS connectivity

## Installation

```bash
# Clone the repository
git clone https://github.com/your-org/cloudwatch-mcp-server.git
cd cloudwatch-mcp-server

# Install dependencies
npm install

# Build
npm run build
```

## Authentication

The server uses the AWS default credential chain:

1. **IAM Role** (recommended for EC2, ECS, Lambda)
2. **Environment Variables**: `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`
3. **Credentials File**: `~/.aws/credentials`
4. **AWS SSO**: Via `aws sso login`

Ensure your credentials have CloudWatch read permissions:
- `cloudwatch:GetMetricData`
- `cloudwatch:ListMetrics`
- `cloudwatch:DescribeAlarms`

## Usage

### With Claude Desktop

Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "cloudwatch": {
      "command": "node",
      "args": ["/path/to/cloudwatch-mcp-server/dist/index.js"],
      "env": {
        "AWS_REGION": "us-east-1"
      }
    }
  }
}
```

### With Cursor

Add to your Cursor MCP settings:

```json
{
  "mcpServers": {
    "cloudwatch": {
      "command": "node",
      "args": ["/path/to/cloudwatch-mcp-server/dist/index.js"],
      "env": {
        "AWS_REGION": "us-east-1"
      }
    }
  }
}
```

### Standalone (HTTP Transport)

```bash
# Run with HTTP transport
npm start -- --transport http --port 8080

# Or using environment variables
MCP_TRANSPORT=http MCP_PORT=8080 npm start
```

### Development

```bash
# Run in development mode
npm run dev

# Run with HTTP transport in development
npm run dev -- --transport http --port 8080
```

## Available Tools

### `aws_cloudwatch_health_check`

Test connectivity to AWS CloudWatch.

**Parameters:**
- `region` (optional): AWS region to check

### `aws_cloudwatch_query_metric`

Query CloudWatch metric data.

**Parameters:**
- `namespace` (required): CloudWatch namespace (e.g., 'AWS/EC2')
- `metricName` (required): Name of the metric
- `dimensions` (optional): Key-value pairs for dimensions
- `statistic` (optional): Average, Sum, Minimum, Maximum, SampleCount (default: Average)
- `period` (optional): Period in seconds (default: 300)
- `startTime` (optional): Start time, ISO 8601 or relative (default: 'now-1h')
- `endTime` (optional): End time, ISO 8601 or 'now' (default: 'now')
- `region` (optional): AWS region

**Example:**
```
Query the average CPU utilization for EC2 instance i-1234567890abcdef0 
over the last 2 hours with 5-minute intervals
```

### `aws_cloudwatch_list_namespaces`

List all available CloudWatch namespaces.

**Parameters:**
- `region` (optional): AWS region

### `aws_cloudwatch_list_metrics`

List CloudWatch metrics with optional filtering.

**Parameters:**
- `namespace` (optional): Filter by namespace
- `metricName` (optional): Filter by metric name
- `region` (optional): AWS region

### `aws_cloudwatch_list_dimension_values`

Get unique values for a metric dimension.

**Parameters:**
- `namespace` (required): CloudWatch namespace
- `metricName` (required): Metric name
- `dimensionName` (required): Dimension to get values for
- `region` (optional): AWS region

**Example:**
```
List all EC2 instance IDs that have CPUUtilization metrics
```

### `aws_cloudwatch_describe_alarms`

Describe CloudWatch alarms.

**Parameters:**
- `alarmNames` (optional): Specific alarm names
- `alarmNamePrefix` (optional): Filter by name prefix
- `stateValue` (optional): Filter by state (OK, ALARM, INSUFFICIENT_DATA)
- `region` (optional): AWS region

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `AWS_REGION` | AWS region for CloudWatch | `us-east-1` |
| `AWS_ACCESS_KEY_ID` | AWS access key | - |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | - |
| `LOG_LEVEL` | Logging level (debug, info, warn, error) | `info` |
| `MCP_TRANSPORT` | Transport type (stdio, http) | `stdio` |
| `MCP_PORT` | Port for HTTP transport | `8080` |

## Example Queries

Once connected to your AI assistant, try:

- "What CloudWatch namespaces are available in my AWS account?"
- "Show me the CPU utilization for my EC2 instances over the last hour"
- "List all CloudWatch alarms that are currently in ALARM state"
- "What metrics are available for Lambda functions?"
- "Get the average response time for my Application Load Balancer"

## License

MIT


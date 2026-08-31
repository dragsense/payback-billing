import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ApiClientError } from "../../../common/api/index.js";
import {
  jsonResult,
  textResult,
  type McpRegistrar,
} from "../../../common/mcp/index.js";
import { HealthApiService } from "../api/health.service.js";

@Injectable()
export class HealthTools implements McpRegistrar {
  constructor(private readonly health: HealthApiService) {}

  register(server: McpServer) {
    server.registerTool(
      "api_health",
      {
        description:
          "Call Nest GET /health and return status (uses MCP_API_BASE_URL)",
      },
      async () => {
        try {
          const data = await this.health.check();
          return jsonResult(data);
        } catch (err) {
          if (err instanceof ApiClientError) {
            return textResult(
              `API health failed (${err.status}): ${err.message}`,
            );
          }
          throw err;
        }
      },
    );
  }
}

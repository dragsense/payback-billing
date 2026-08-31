import { Injectable } from "@nestjs/common";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  jsonResult,
  textResult,
  type McpRegistrar,
} from "../../../common/mcp/index.js";

@Injectable()
export class PlatformTools implements McpRegistrar {
  register(server: McpServer) {
    server.registerTool(
      "hello",
      { description: "Say hello to the payback-billing MCP server" },
      async () => textResult("Hello from payback-billing MCP"),
    );

    server.registerTool(
      "server_info",
      { description: "Return MCP server metadata as JSON" },
      async () =>
        jsonResult({
          name: "payback-billing-mcp",
          role: "Agent surface over the Nest API",
          structure: "modules/{platform,health} + common/api",
        }),
    );
  }
}

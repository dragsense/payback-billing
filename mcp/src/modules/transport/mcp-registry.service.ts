import { Injectable, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpConfig } from "../../config/index.js";
import type { McpRegistrar } from "../../common/mcp/index.js";
import {
  PlatformPrompts,
  PlatformResources,
  PlatformTools,
} from "../platform/index.js";
import { HealthTools } from "../health/index.js";

@Injectable()
export class McpRegistryService implements OnModuleInit {
  private registrars: McpRegistrar[] = [];
  private name: string;
  private version: string;

  constructor(
    config: ConfigService,
    private readonly platformTools: PlatformTools,
    private readonly platformResources: PlatformResources,
    private readonly platformPrompts: PlatformPrompts,
    private readonly healthTools: HealthTools,
  ) {
    const mcp = config.getOrThrow<McpConfig>("mcp");
    this.name = mcp.name;
    this.version = mcp.version;
  }

  onModuleInit() {
    this.registrars = [
      this.platformTools,
      this.platformResources,
      this.platformPrompts,
      this.healthTools,
    ];
  }

  /** New McpServer per Streamable HTTP connection (SDK: one Protocol per transport). */
  createServer(): McpServer {
    const server = new McpServer({
      name: this.name,
      version: this.version,
    });
    for (const registrar of this.registrars) {
      registrar.register(server);
    }
    return server;
  }

  httpInfo() {
    return {
      name: this.name,
      version: this.version,
      transport: "streamable-http",
      usage: "POST JSON-RPC to this URL. Not a web UI.",
    };
  }
}

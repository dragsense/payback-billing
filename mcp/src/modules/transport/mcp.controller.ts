import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpException,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { McpRegistryService } from "./mcp-registry.service.js";

const jsonRpcMethodNotAllowed = {
  jsonrpc: "2.0" as const,
  error: {
    code: -32000,
    message: "Method not allowed (stateless Streamable HTTP).",
  },
  id: null,
};

/** Gateway rewrites /mcp/ → / so this listens at the container root. */
@Controller()
export class McpController {
  constructor(private readonly registry: McpRegistryService) {}

  @Get()
  info(@Headers("accept") accept?: string) {
    if (accept?.includes("text/event-stream")) {
      throw new HttpException(jsonRpcMethodNotAllowed, 405);
    }
    return this.registry.httpInfo();
  }

  @Post()
  async handlePost(@Req() req: Request, @Res() res: Response) {
    const server = this.registry.createServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }

  @Delete()
  deleteSession() {
    throw new HttpException(jsonRpcMethodNotAllowed, 405);
  }
}

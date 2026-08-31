import { Module } from "@nestjs/common";
import { PlatformTools } from "./tools/platform.tools.js";
import { PlatformResources } from "./resources/platform.resources.js";
import { PlatformPrompts } from "./prompts/platform.prompts.js";

@Module({
  providers: [PlatformTools, PlatformResources, PlatformPrompts],
  exports: [PlatformTools, PlatformResources, PlatformPrompts],
})
export class PlatformModule {}

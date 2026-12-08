import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { registerProjectTools } from './project-tools.js';
import { registerMessageTools } from './message-tools.js';

const server = new McpServer({ name: 'echo-server', version: '1.0.0' });

server.registerTool(
  'echo',
  {
    description: 'Return the input string unchanged.',
    inputSchema: { input: z.string() },
  },
  ({ input }) => {
    console.error('[echo] received: %s', input);
    return { content: [{ type: 'text', text: input }] };
  },
);

registerProjectTools(server);
registerMessageTools(server);

await server.connect(new StdioServerTransport());

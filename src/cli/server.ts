import { McpServer, fromJsonSchema } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { run } from '../core/engine.ts'
import { schemas } from '../core/schema.ts'
import { need, problem, renderResult, type Tool, type Values, type Json } from '../core/contract.ts'

export function serve(tools: Tool[], version: string) {
  const distinct = new Set(tools.map((t) => t.spec.id))
  need(tools.length && distinct.size === tools.length, 'Provide one or more distinct tool IDs.')
  return serveStdio(
    () => {
      const server = new McpServer({ name: 'toolfold', version }, { capabilities: { tools: {} } })
      for (const tool of tools) {
        const { id, title, description } = tool.spec
        const schema = schemas(tool.spec)
        server.registerTool(
          id,
          {
            title,
            description,
            inputSchema: fromJsonSchema<Values>(schema.inputSchema),
            outputSchema: fromJsonSchema<{ result: Json }>(schema.outputSchema),
            annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
          },
          async (input: Values) => {
            try {
              const result = await run(tool, input)
              return {
                content: [{ type: 'text' as const, text: renderResult(tool.spec, result) }],
                structuredContent: { result },
              }
            } catch (error) {
              return { isError: true, content: [{ type: 'text' as const, text: problem(error).en }] }
            }
          },
        )
      }
      return server
    },
    { legacy: 'serve', onerror: (e) => process.stderr.write('ToolFold MCP: ' + problem(e).en + '\n') },
  )
}

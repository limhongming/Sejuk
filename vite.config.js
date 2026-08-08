import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import aiDocument from './api/ai-document.js'
import aiQuery from './api/ai-query.js'
import aiSupervisor from './api/ai-supervisor.js'

const handlers = {
  '/api/ai-query': aiQuery,
  '/api/ai-supervisor': aiSupervisor,
  '/api/ai-document': aiDocument,
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['OPENAI_API_KEY', 'OPENAI_MODEL', 'OPENAI_VISION_MODEL', 'OPENAI_REASONING_EFFORT', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'ALLOW_MOCK_AI']) {
    if (env[key]) process.env[key] = env[key]
  }

  return {
    plugins: [
      react(),
      {
        name: 'local-api-functions',
        configureServer(server) {
          Object.entries(handlers).forEach(([path, handler]) => {
            server.middlewares.use(path, async (request, response) => {
              try {
                request.body = await readJsonBody(request)
                const apiResponse = createApiResponse(response)
                await handler(request, apiResponse)
              } catch (error) {
                response.statusCode = 500
                response.setHeader('Content-Type', 'application/json')
                response.end(JSON.stringify({ error: error.message || 'Local API request failed.' }))
              }
            })
          })
        },
      },
    ],
  }
})

const readJsonBody = (request) => new Promise((resolve, reject) => {
  let raw = ''
  request.on('data', (chunk) => {
    raw += chunk
    if (raw.length > 8_000_000) reject(new Error('Request body is too large.'))
  })
  request.on('end', () => {
    if (!raw) return resolve({})
    try { resolve(JSON.parse(raw)) } catch { reject(new Error('Request body must be valid JSON.')) }
  })
  request.on('error', reject)
})

const createApiResponse = (response) => ({
  status(code) {
    response.statusCode = code
    return this
  },
  json(payload) {
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify(payload))
    return this
  },
})

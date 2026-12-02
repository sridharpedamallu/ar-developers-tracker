export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'AR Developers Tracker API',
    version: '1.0.0',
    description: 'Construction Project Portfolio, Finance, Enquiries & Document Repository REST API'
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    }
  },
  paths: {
    '/health': {
      get: { summary: 'Health check', responses: { '200': { description: 'OK' } } }
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' }
                }
              }
            }
          }
        },
        responses: { '200': { description: 'Authenticated' }, '401': { description: 'Invalid credentials' } }
      }
    },
    '/auth/me': {
      get: {
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user' } }
      }
    },
    '/users': {
      get: { summary: 'List users (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'User list' } } },
      post: { summary: 'Create user (Admin)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'User created' } } }
    }
  }
};
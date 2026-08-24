export const openapi = {
  openapi: "3.0.3",
  info: { title: "TaskFlow API", version: "1.0.0", description: "Multi-tenant project and task management API" },
  servers: [{ url: "http://localhost:4000" }],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: { type: "object", properties: { error: { type: "string" }, code: { type: "string" }, details: { type: "object" } } },
      Project: { type: "object", properties: { id: { type: "string", format: "uuid" }, name: { type: "string" }, description: { type: "string", nullable: true } } },
      Task: { type: "object", properties: { id: { type: "string", format: "uuid" }, title: { type: "string" }, status: { enum: ["todo", "in_progress", "review", "done"] }, priority: { enum: ["low", "medium", "high", "urgent"] } } }
    }
  },
  paths: {
    "/auth/register": { post: { summary: "Register user and organization", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name","email","password","organizationName"], properties: { name:{type:"string"}, email:{type:"string"}, password:{type:"string"}, organizationName:{type:"string"} } } } } }, responses: { "201": { description: "Registered" } } } },
    "/auth/login": { post: { summary: "Login", responses: { "200": { description: "Authenticated" }, "401": { description: "Invalid credentials" } } } },
    "/auth/refresh": { post: { summary: "Rotate refresh token", responses: { "200": { description: "Tokens rotated" } } } },
    "/auth/logout": { post: { summary: "Revoke refresh token", responses: { "204": { description: "Logged out" } } } },
    "/projects": {
      get: { summary: "List projects", security: [{ bearerAuth: [] }], responses: { "200": { description: "Paginated projects" } } },
      post: { summary: "Create project", security: [{ bearerAuth: [] }], responses: { "201": { description: "Created" } } }
    },
    "/projects/{projectId}": {
      get: { summary: "Get project", security: [{ bearerAuth: [] }], parameters: [{ name:"projectId", in:"path", required:true, schema:{type:"string",format:"uuid"} }], responses: { "200": {description:"Project"}, "403":{description:"Cross-tenant forbidden"} } },
      patch: { summary: "Update project", security: [{ bearerAuth: [] }], parameters: [{ name:"projectId", in:"path", required:true, schema:{type:"string",format:"uuid"} }], responses: { "200": {description:"Updated"} } },
      delete: { summary: "Soft delete project (org_admin)", security: [{ bearerAuth: [] }], parameters: [{ name:"projectId", in:"path", required:true, schema:{type:"string",format:"uuid"} }], responses: { "204": {description:"Deleted"} } }
    },
    "/projects/{projectId}/tasks": {
      get: { summary: "List/filter tasks", security: [{ bearerAuth: [] }], parameters: [{name:"projectId",in:"path",required:true,schema:{type:"string",format:"uuid"}}], responses: {"200":{description:"Paginated tasks"}} },
      post: { summary: "Create task", security: [{ bearerAuth: [] }], parameters: [{name:"projectId",in:"path",required:true,schema:{type:"string",format:"uuid"}}], responses: {"201":{description:"Created"}} }
    },
    "/tasks/{taskId}": {
      get: { summary:"Get task", security:[{bearerAuth:[]}], responses:{"200":{description:"Task"},"403":{description:"Cross-tenant forbidden"}} },
      patch: { summary:"Update task", security:[{bearerAuth:[]}], responses:{"200":{description:"Updated"}} },
      delete: { summary:"Soft delete task", security:[{bearerAuth:[]}], responses:{"204":{description:"Deleted"}} }
    },
    "/tasks/{taskId}/assignments": { post: { summary:"Assign organization member and enqueue email", security:[{bearerAuth:[]}], responses:{"201":{description:"Assigned; returns jobId"}} } },
    "/tasks/{taskId}/assignments/{userId}": { delete: { summary:"Unassign user", security:[{bearerAuth:[]}], responses:{"204":{description:"Unassigned"}} } },
    "/projects/{projectId}/dashboard": { get: { summary:"Task counts grouped by status", security:[{bearerAuth:[]}], responses:{"200":{description:"Counts"}} } },
    "/jobs/{id}": { get: { summary:"Get background job status", security:[{bearerAuth:[]}], responses:{"200":{description:"pending | active | completed | failed"}} } }
  }
} as const;

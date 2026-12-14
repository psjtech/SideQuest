// OpenAPI 3.1 description of the API, shown at /api/docs (Swagger UI) and
// available as JSON at /api/openapi.json. Kept next to the code so it is
// updated together with the routes.

const json = (schema, description = "OK") => ({ description, content: { "application/json": { schema } } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const error = (description) => json(ref("Error"), description);
const body = (schema) => ({ required: true, content: { "application/json": { schema } } });
const idParam = { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } };
const query = (name, schema, description) => ({ name, in: "query", schema, description });
const session = [{ session: [] }];

const E = {
  401: error("Not logged in (UNAUTHENTICATED)"),
  403: error("Logged in but not allowed (FORBIDDEN)"),
  404: error("Not found, or another user's draft (NOT_FOUND)"),
  409: error("Not allowed in the current state (e.g. MISSION_LOCKED)"),
  422: error("Invalid input (VALIDATION_ERROR), with one message per field"),
};

const missionInput = {
  type: "object",
  required: ["title", "presentation", "category_id", "mode", "objectives"],
  properties: {
    title: { type: "string", minLength: 3, maxLength: 80 },
    presentation: { type: "string", minLength: 20, maxLength: 600 },
    category_id: { type: "string", format: "uuid" },
    mode: { enum: ["standard", "secret_timed"] },
    duration_minutes: { type: ["integer", "null"], minimum: 5, maximum: 1440, description: "Required for secret_timed, null for standard" },
    latitude: { type: ["number", "null"], minimum: -90, maximum: 90 },
    longitude: { type: ["number", "null"], minimum: -180, maximum: 180 },
    min_completed_missions: { type: "integer", minimum: 0, default: 0 },
    min_account_age_days: { type: "integer", minimum: 0, default: 0 },
    conditions_note: { type: "string", maxLength: 300, default: "" },
    objectives: {
      type: "array", minItems: 1, maxItems: 10,
      items: {
        type: "object", required: ["description", "proof_requirement"],
        properties: {
          description: { type: "string", minLength: 5, maxLength: 300 },
          proof_requirement: { enum: ["none", "text", "image", "text_or_image"] },
        },
      },
    },
  },
};

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "SideQuest API",
    version: "0.6.0",
    description:
      "REST API of SideQuest (Group 2627_019). All routes are under /api. Authentication uses a server-side " +
      "session: log in with POST /auth/login and the HttpOnly cookie `sq.sid` is sent automatically. " +
      'Errors always have the form {"error": {"code", "message", "details"?}}. ' +
      "Request bodies are JSON of at most 100 KB: malformed JSON gets 400 BAD_JSON, a larger body 413 PAYLOAD_TOO_LARGE.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: { session: { type: "apiKey", in: "cookie", name: "sq.sid" } },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string", examples: ["VALIDATION_ERROR"] },
              message: { type: "string" },
              details: { type: "object", properties: { fields: { type: "array", items: { type: "object", properties: { field: { type: "string" }, message: { type: "string" } } } } } },
            },
          },
        },
      },
      OwnProfile: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" }, username: { type: "string" }, email: { type: "string" },
          role: { enum: ["USER", "ADMIN"] }, display_name: { type: "string" }, bio: { type: "string" },
          preferred_area: { type: "string" }, created_at: { type: "string", format: "date-time" },
        },
      },
      Category: { type: "object", properties: { id: { type: "string", format: "uuid" }, name: { type: "string" }, active: { type: "boolean" } } },
      MissionInput: missionInput,
      MissionSummary: {
        type: "object",
        description: "Public summary. For secret_timed missions `objectives` is absent; only `objective_count` is given (R03.4).",
        properties: {
          id: { type: "string", format: "uuid" }, title: { type: "string" }, presentation: { type: "string" },
          category: ref("Category"), mode: { enum: ["standard", "secret_timed"] },
          duration_minutes: { type: ["integer", "null"] },
          location: { type: ["object", "null"], properties: { latitude: { type: "number" }, longitude: { type: "number" } } },
          conditions: { type: "object", properties: { min_completed_missions: { type: "integer" }, min_account_age_days: { type: "integer" }, note: { type: "string" } } },
          objective_count: { type: "integer" },
          objectives: { type: "array", items: { type: "object", properties: { position: { type: "integer" }, description: { type: "string" }, proof_requirement: { type: "string" } } } },
          status: { enum: ["draft", "published", "withdrawn"] },
          availability: { enum: ["available", "active", "completed", "withdrawn"], description: "Computed for the viewer (R03.3)" },
          creator: { type: "object", properties: { username: { type: "string" }, display_name: { type: "string" } } },
          is_owner: { type: "boolean", description: "Only in the creator's view, which also includes secret objectives, acceptance_count and locked" },
        },
      },
    },
  },
  paths: {
    "/health": { get: { tags: ["System"], summary: "Server and database status", responses: { 200: json({ type: "object" }), 503: json({ type: "object" }, "Database unreachable") } } },

    "/auth/register": { post: {
      tags: ["Accounts"], summary: "Register and log in (R01.1, R01.2)",
      requestBody: body({ type: "object", required: ["username", "email", "password"], properties: {
        username: { type: "string", pattern: "^[A-Za-z0-9_]{3,20}$" }, email: { type: "string", format: "email" },
        password: { type: "string", minLength: 10, description: "Upper and lower case, a digit and a symbol" } } }),
      responses: { 201: json({ type: "object", properties: { user: ref("OwnProfile") } }, "Created; session cookie set"), 409: error("USERNAME_TAKEN or EMAIL_TAKEN"), 422: E[422] },
    } },
    "/auth/login": { post: {
      tags: ["Accounts"], summary: "Log in with username or email (R01.3)",
      description: "After 5 failures within 15 minutes the account is blocked for 15 minutes. Every failure gives the same generic error.",
      requestBody: body({ type: "object", required: ["login", "password"], properties: { login: { type: "string" }, password: { type: "string" } } }),
      responses: { 200: json({ type: "object", properties: { user: ref("OwnProfile") } }, "Logged in; session cookie set"), 401: error("INVALID_CREDENTIALS (also while locked out)"), 403: error("ACCOUNT_DEACTIVATED") },
    } },
    "/auth/logout": { post: { tags: ["Accounts"], summary: "Delete the session on the server", responses: { 204: { description: "Logged out" } } } },

    "/me": {
      get: { tags: ["Profile"], summary: "Own profile", security: session, responses: { 200: json({ type: "object", properties: { user: ref("OwnProfile") } }), 401: E[401] } },
      patch: { tags: ["Profile"], summary: "Edit display name, bio, preferred area (R01.4)", security: session,
        requestBody: body({ type: "object", additionalProperties: false, properties: { display_name: { type: "string", maxLength: 50 }, bio: { type: "string", maxLength: 300 }, preferred_area: { type: "string", maxLength: 80 } } }),
        responses: { 200: json({ type: "object", properties: { user: ref("OwnProfile") } }), 401: E[401], 422: E[422] } },
    },
    "/me/password": { post: { tags: ["Profile"], summary: "Change password; other sessions are ended (R01.8)", security: session,
      requestBody: body({ type: "object", required: ["current_password", "new_password"], properties: { current_password: { type: "string" }, new_password: { type: "string" } } }),
      responses: { 204: { description: "Changed" }, 401: E[401], 422: E[422] } } },
    "/me/missions": { get: { tags: ["Profile"], summary: "Missions I created, in every state", security: session, responses: { 200: json({ type: "object" }), 401: E[401] } } },
    "/users/{username}": { get: { tags: ["Profile"], summary: "Public profile: username, display name, bio (R01.4)",
      parameters: [{ name: "username", in: "path", required: true, schema: { type: "string" } }], responses: { 200: json({ type: "object" }), 404: E[404] } } },

    "/categories": { get: { tags: ["Categories"], summary: "Active categories", responses: { 200: json({ type: "object", properties: { categories: { type: "array", items: ref("Category") } } }) } } },

    "/admin/users": { get: { tags: ["Administration"], summary: "List and search users (R01.5)", security: session,
      parameters: [query("q", { type: "string" }, "Part of username, email or display name")], responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403] } } },
    "/admin/users/{id}": { patch: { tags: ["Administration"], summary: "Activate or deactivate a user; deactivation ends their sessions (R01.5)", security: session,
      parameters: [idParam], requestBody: body({ type: "object", required: ["active"], properties: { active: { type: "boolean" } } }),
      responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403], 404: E[404], 409: error("CANNOT_DEACTIVATE_SELF") } } },
    "/admin/categories": {
      get: { tags: ["Administration"], summary: "All categories, including deactivated", security: session, responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403] } },
      post: { tags: ["Administration"], summary: "Add a category (R01.6)", security: session,
        requestBody: body({ type: "object", required: ["name"], properties: { name: { type: "string", minLength: 2, maxLength: 40 } } }),
        responses: { 201: json({ type: "object" }, "Created"), 401: E[401], 403: E[403], 409: error("CATEGORY_EXISTS"), 422: E[422] } },
    },
    "/admin/categories/{id}": { patch: { tags: ["Administration"], summary: "Rename and/or (de)activate a category; no delete (R01.6)", security: session,
      parameters: [idParam], requestBody: body({ type: "object", properties: { name: { type: "string" }, active: { type: "boolean" } } }),
      responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403], 404: E[404], 409: error("CATEGORY_EXISTS") } } },

    "/missions": {
      get: { tags: ["Missions"], summary: "Public list with search and filters (R03.1–R03.4)",
        description: "Only published missions of active creators. Search looks at title and presentation only. Withdrawn missions appear only with status=withdrawn.",
        parameters: [
          query("q", { type: "string" }, "Keyword"), query("category", { type: "string", format: "uuid" }),
          query("mode", { enum: ["standard", "secret_timed"] }), query("status", { enum: ["available", "active", "completed", "withdrawn"] }, "Viewer's availability status"),
          query("page", { type: "integer", minimum: 1, default: 1 }), query("page_size", { type: "integer", minimum: 1, maximum: 50, default: 12 }),
        ],
        responses: { 200: json({ type: "object", properties: { missions: { type: "array", items: ref("MissionSummary") }, page: { type: "integer" }, page_size: { type: "integer" }, total: { type: "integer" }, total_pages: { type: "integer" } } }), 422: E[422] } },
      post: { tags: ["Missions"], summary: "Create a draft (R02.1)", security: session, requestBody: body(ref("MissionInput")),
        responses: { 201: json({ type: "object", properties: { mission: ref("MissionSummary") } }, "Created as draft"), 401: E[401], 422: E[422] } },
    },
    "/missions/map": { get: { tags: ["Missions"], summary: "Published missions with a location inside a bounding box (R03.5)",
      parameters: [{ name: "bbox", in: "query", required: true, schema: { type: "string" }, example: "14.18,40.79,14.30,40.87", description: "minLon,minLat,maxLon,maxLat" }],
      responses: { 200: json({ type: "object" }), 422: E[422] } } },
    "/missions/{id}": {
      get: { tags: ["Missions"], summary: "Public summary, or the full mission for its creator (R03.4)", parameters: [idParam],
        responses: { 200: json({ type: "object", properties: { mission: ref("MissionSummary") } }), 404: E[404] } },
      patch: { tags: ["Missions"], summary: "Replace the content; only before the first acceptance (R02.3)", security: session, parameters: [idParam], requestBody: body(ref("MissionInput")),
        responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403], 404: E[404], 409: error("MISSION_LOCKED or MISSION_WITHDRAWN"), 422: E[422] } },
      delete: { tags: ["Missions"], summary: "Delete a draft (R02.2)", security: session, parameters: [idParam],
        responses: { 204: { description: "Deleted" }, 401: E[401], 403: E[403], 404: E[404], 409: error("MISSION_NOT_DRAFT") } },
    },
    "/missions/{id}/publish": { post: { tags: ["Missions"], summary: "draft → published (R02.2)", security: session, parameters: [idParam],
      responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403], 404: E[404], 409: error("INVALID_TRANSITION, CATEGORY_INACTIVE or NO_OBJECTIVES") } } },
    "/missions/{id}/withdraw": { post: { tags: ["Missions"], summary: "published → withdrawn, irreversible; active participants notified (R02.7)", security: session, parameters: [idParam],
      responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403], 404: E[404], 409: error("INVALID_TRANSITION") } } },
    "/missions/{id}/preview": { get: { tags: ["Missions"], summary: "Creator preview of the public summary (R02.5)", security: session, parameters: [idParam],
      responses: { 200: json({ type: "object" }), 401: E[401], 403: E[403], 404: E[404] } } },
  },
};

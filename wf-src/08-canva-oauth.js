const L = require("./lib");

const ALL_SCOPES = [
  "brandtemplate:meta:read",
  "design:permission:read",
  "folder:permission:read",
  "design:permission:write",
  "app:read",
  "profile:read",
  "folder:permission:write",
  "design:meta:read",
  "brandtemplate:content:write",
  "app:write",
  "design:content:write",
  "asset:write",
  "folder:write",
  "brandtemplate:content:read",
  "design:content:read",
  "folder:read",
  "design:meta:write",
  "asset:read",
].join(" ");

const routeCode = [
  "const q = $json.query || {};",
  "const cfg = { clientId: $json.clientId, clientSecret: $json.clientSecret, redirectUri: $json.redirectUri, scope: $json.scope };",
  "const sd = $getWorkflowStaticData('global');",
  "const store = sd.canva || {};",
  "function cleanCode(v) { return String(v == null ? '' : v).replace(/#_$/, '').trim(); }",
  "if (q.error) {",
  "  return [{ json: { action: 'error', error: String(q.error), error_description: String(q.error_description || '') } }];",
  "}",
  "if (q.refresh_token) {",
  "  return [{ json: { action: 'refresh', cfg: cfg, refresh_token: String(q.refresh_token).trim() } }];",
  "}",
  "if (q.code) {",
  "  const state = String(q.state || '');",
  "  const entry = store[state];",
  "  if (!entry || !entry.verifier) {",
  "    return [{ json: { action: 'error', error: 'state_expired', error_description: 'Sesi authorize tidak ditemukan/kadaluarsa. Buka ulang URL start (tanpa code) lalu authorize lagi.' } }];",
  "  }",
  "  delete store[state];",
  "  sd.canva = store;",
  "  return [{ json: { action: 'callback', cfg: cfg, code: cleanCode(q.code), state: state, verifier: entry.verifier, redirect_uri: entry.redirect_uri || cfg.redirectUri } }];",
  "}",
  "return [{ json: { action: 'start', cfg: cfg } }];",
].join("\n");

const startCode = [
  "const cfg = $('Route').first().json.cfg;",
  "const verifier = $('Crypto Verifier').first().json.verifier;",
  "const b64 = String($('Crypto Hash').first().json.challengeB64 || '');",
  "const challenge = b64.replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');",
  "const state = verifier.slice(0, 32);",
  "const webhookUrl = ($('Webhook').first().json || {}).webhookUrl || '';",
  "const redirectUri = webhookUrl || cfg.redirectUri;",
  "const sd = $getWorkflowStaticData('global');",
  "sd.canva = sd.canva || {};",
  "sd.canva[state] = { verifier: verifier, redirect_uri: redirectUri, created_at: new Date().toISOString() };",
  "const query = ['code_challenge=' + encodeURIComponent(challenge), 'code_challenge_method=S256', 'scope=' + encodeURIComponent(cfg.scope), 'response_type=code', 'client_id=' + encodeURIComponent(cfg.clientId), 'state=' + encodeURIComponent(state), 'redirect_uri=' + encodeURIComponent(redirectUri)].join('&');",
  "const authorizeUrl = 'https://www.canva.com/api/oauth/authorize?' + query;",
  "return [{ json: { authorizeUrl: authorizeUrl, state: state, redirectUri: redirectUri } }];",
].join("\n");

const parseCode = [
  "const r = $input.first().json || {};",
  "const ok = !!r.access_token;",
  "return [{ json: { ok: ok, access_token: r.access_token || '', refresh_token: r.refresh_token || '', token_type: r.token_type || '', expires_in: r.expires_in || null, scope: r.scope || '', error: ok ? '' : (r.error || r.message || 'token_exchange_failed'), error_description: r.error_description || '' } }];",
].join("\n");

function rule(key, index) {
  return {
    conditions: {
      options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
      conditions: [{ id: "r" + index, leftValue: "={{ $json.action }}", rightValue: key, operator: { type: "string", operation: "equals" } }],
      combinator: "and",
    },
    renameOutput: true,
    outputKey: key,
  };
}

const nodes = [
  {
    id: "n_wh",
    name: "Webhook",
    type: "n8n-nodes-base.webhook",
    typeVersion: 2.2,
    position: [0, 0],
    webhookId: "21480460-39bb-4874-8111-27c3581c9ee0",
    parameters: { httpMethod: "GET", path: "canva-oauth", authentication: "none", responseMode: "responseNode", options: {} },
  },
  {
    id: "n_cfg",
    name: "Config",
    type: "n8n-nodes-base.set",
    typeVersion: 3.4,
    position: [220, 0],
    parameters: {
      assignments: {
        assignments: [
          { id: "a1", name: "clientId", value: "ISI_CANVA_CLIENT_ID", type: "string" },
          { id: "a2", name: "clientSecret", value: "ISI_CANVA_CLIENT_SECRET", type: "string" },
          { id: "a3", name: "redirectUri", value: "https://discharge-nothing-viewpicture-auctions.trycloudflare.com/webhook/canva-oauth", type: "string" },
          { id: "a4", name: "scope", value: ALL_SCOPES, type: "string" },
        ],
      },
      includeOtherFields: true,
      options: {},
    },
  },
  L.codeNode("n_route", "Route", [440, 0], routeCode),
  {
    id: "n_sw",
    name: "Switch Action",
    type: "n8n-nodes-base.switch",
    typeVersion: 3,
    position: [660, 0],
    parameters: { rules: { values: [rule("start", 0), rule("callback", 1), rule("refresh", 2), rule("error", 3)] }, options: {} },
  },
  {
    id: "n_gen",
    name: "Crypto Verifier",
    type: "n8n-nodes-base.crypto",
    typeVersion: 2,
    position: [880, -260],
    parameters: { action: "generate", dataPropertyName: "verifier", encodingType: "hex", stringLength: 64 },
  },
  {
    id: "n_hash",
    name: "Crypto Hash",
    type: "n8n-nodes-base.crypto",
    typeVersion: 2,
    position: [1100, -260],
    parameters: { action: "hash", binaryData: false, type: "SHA256", value: "={{ $json.verifier }}", dataPropertyName: "challengeB64", encoding: "base64" },
  },
  L.codeNode("n_start", "Build Start Page", [1320, -260], startCode),
  {
    id: "n_rs",
    name: "Respond Start",
    type: "n8n-nodes-base.respondToWebhook",
    typeVersion: 1.5,
    position: [1540, -260],
    parameters: {
      respondWith: "redirect",
      redirectURL: "={{ $json.authorizeUrl }}",
      options: {},
    },
  },
  {
    id: "n_token",
    name: "Canva Token",
    type: "n8n-nodes-base.httpRequest",
    typeVersion: 4.2,
    position: [880, -20],
    parameters: {
      method: "POST",
      url: "https://api.canva.com/rest/v1/oauth/token",
      sendBody: true,
      contentType: "form-urlencoded",
      bodyParameters: {
        parameters: [
          { name: "grant_type", value: "authorization_code" },
          { name: "code", value: "={{ $json.code }}" },
          { name: "code_verifier", value: "={{ $json.verifier }}" },
          { name: "redirect_uri", value: "={{ $json.redirect_uri }}" },
          { name: "client_id", value: "={{ $json.cfg.clientId }}" },
          { name: "client_secret", value: "={{ $json.cfg.clientSecret }}" },
        ],
      },
      options: { response: { response: { neverError: true, responseFormat: "json" } } },
    },
  },
  L.codeNode("n_pcb", "Parse Callback", [1100, -20], parseCode),
  {
    id: "n_rc",
    name: "Respond Callback",
    type: "n8n-nodes-base.respondToWebhook",
    typeVersion: 1.5,
    position: [1320, -20],
    parameters: { respondWith: "firstIncomingItem", options: {} },
  },
  {
    id: "n_refresh",
    name: "Canva Refresh",
    type: "n8n-nodes-base.httpRequest",
    typeVersion: 4.2,
    position: [880, 220],
    parameters: {
      method: "POST",
      url: "https://api.canva.com/rest/v1/oauth/token",
      sendBody: true,
      contentType: "form-urlencoded",
      bodyParameters: {
        parameters: [
          { name: "grant_type", value: "refresh_token" },
          { name: "refresh_token", value: "={{ $json.refresh_token }}" },
          { name: "client_id", value: "={{ $json.cfg.clientId }}" },
          { name: "client_secret", value: "={{ $json.cfg.clientSecret }}" },
        ],
      },
      options: { response: { response: { neverError: true, responseFormat: "json" } } },
    },
  },
  L.codeNode("n_prf", "Parse Refresh", [1100, 220], parseCode),
  {
    id: "n_rr",
    name: "Respond Refresh",
    type: "n8n-nodes-base.respondToWebhook",
    typeVersion: 1.5,
    position: [1320, 220],
    parameters: { respondWith: "firstIncomingItem", options: {} },
  },
  {
    id: "n_re",
    name: "Respond Error",
    type: "n8n-nodes-base.respondToWebhook",
    typeVersion: 1.5,
    position: [880, 420],
    parameters: { respondWith: "firstIncomingItem", options: {} },
  },
];

const connections = {};
connections["Webhook"] = { main: [[{ node: "Config", type: "main", index: 0 }]] };
connections["Config"] = { main: [[{ node: "Route", type: "main", index: 0 }]] };
connections["Route"] = { main: [[{ node: "Switch Action", type: "main", index: 0 }]] };
connections["Switch Action"] = {
  main: [
    [{ node: "Crypto Verifier", type: "main", index: 0 }],
    [{ node: "Canva Token", type: "main", index: 0 }],
    [{ node: "Canva Refresh", type: "main", index: 0 }],
    [{ node: "Respond Error", type: "main", index: 0 }],
  ],
};
connections["Crypto Verifier"] = { main: [[{ node: "Crypto Hash", type: "main", index: 0 }]] };
connections["Crypto Hash"] = { main: [[{ node: "Build Start Page", type: "main", index: 0 }]] };
connections["Build Start Page"] = { main: [[{ node: "Respond Start", type: "main", index: 0 }]] };
connections["Canva Token"] = { main: [[{ node: "Parse Callback", type: "main", index: 0 }]] };
connections["Parse Callback"] = { main: [[{ node: "Respond Callback", type: "main", index: 0 }]] };
connections["Canva Refresh"] = { main: [[{ node: "Parse Refresh", type: "main", index: 0 }]] };
connections["Parse Refresh"] = { main: [[{ node: "Respond Refresh", type: "main", index: 0 }]] };

L.save("08-canva-oauth.json", {
  name: "08 - Canva OAuth Token Generator",
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

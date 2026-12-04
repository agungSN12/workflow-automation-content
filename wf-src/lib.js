const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'workflows');
const SS = '1qtLGya59BnofBcmxJPTbU9MtL-ahvYNd6K6pyXl5DZs';

const CREDS = {
  sheets: { googleSheetsOAuth2Api: { id: '2e88CChbWkj7F5rM', name: 'Google Sheets account' } },
  opencode: { openAiApi: { id: 'qwjeWwDQxmFLXcLQ', name: 'OpenAI account' } },
  telegram: { telegramApi: { id: 'Z0cUAyunIqDTMyIS', name: 'Telegram account' } },
  postiz: { httpHeaderAuth: { id: 'o93Jbm4reX9EA28J', name: 'Postiz Header Auth' } },
  canva: { canvaOAuth2Api: { id: 'F9aFUxB0sxaXWw3X', name: 'Canva OAuth2 (Pipeline)' } },
  anthropic: { anthropicApi: { id: 'iwtzJx0dXdbKX5A0', name: 'Anthropic account (WF04)' } },
  openrouter: { openRouterApi: { id: 'LAz7a5RJM1fFRn18', name: 'OpenRouter account' } },
};

const CANVA = {
  singleTemplateId: 'EAHcaOq0bT4',
  carouselTemplateId: 'EAHcaCrkaQQ',
  folderId: 'FAHcaOpvf-k',
};

function doc() {
  return { __rl: true, mode: 'id', value: SS };
}

function sheet(name) {
  return { __rl: true, mode: 'name', value: name };
}

function gsRead(id, name, pos, sheetName) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.googleSheets',
    typeVersion: 4.7,
    position: pos,
    parameters: {
      operation: 'read',
      documentId: doc(),
      sheetName: sheet(sheetName),
      options: {},
    },
    credentials: CREDS.sheets,
  };
}

function gsWrite(id, name, pos, sheetName, operation, match) {
  const columns = { mappingMode: 'autoMapInputData', value: {}, schema: [] };
  if (match) columns.matchingColumns = [match];
  return {
    id,
    name,
    type: 'n8n-nodes-base.googleSheets',
    typeVersion: 4.7,
    position: pos,
    parameters: { operation, documentId: doc(), sheetName: sheet(sheetName), columns, options: {} },
    credentials: CREDS.sheets,
  };
}

function codeNode(id, name, pos, jsCode) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: pos,
    parameters: { jsCode },
  };
}

function manual(id, name, pos) {
  return { id, name, type: 'n8n-nodes-base.manualTrigger', typeVersion: 1, position: pos, parameters: {} };
}

function setNode(id, name, pos, assignments) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.set',
    typeVersion: 3.4,
    position: pos,
    parameters: { assignments: { assignments }, options: {} },
  };
}

function telegram(id, name, pos) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.telegram',
    typeVersion: 1.2,
    position: pos,
    parameters: {
      resource: 'message',
      operation: 'sendMessage',
      chatId: '={{ $json.chatId }}',
      text: '={{ $json.text }}',
      additionalFields: { parse_mode: 'HTML', appendAttribution: false },
    },
    credentials: CREDS.telegram,
    retryOnFail: true,
    maxTries: 5,
    waitBetweenTries: 5000,
  };
}

function httpJson(id, name, pos, method, url, opts) {
  opts = opts || {};
  const p = { method, url, options: { response: { response: { neverError: true, responseFormat: 'json' } } } };
  if (opts.sheetsAuth) {
    p.authentication = 'predefinedCredentialType';
    p.nodeCredentialType = 'googleSheetsOAuth2Api';
  } else if (opts.canvaAuth) {
    p.authentication = 'predefinedCredentialType';
    p.nodeCredentialType = 'canvaOAuth2Api';
  } else if (opts.headerAuth) {
    p.authentication = 'genericCredentialType';
    p.genericAuthType = 'httpHeaderAuth';
  }
  if (opts.body) {
    p.sendBody = true;
    p.specifyBody = 'json';
    p.jsonBody = opts.body;
  }
  if (opts.headers) p.headerParameters = { parameters: opts.headers };
  const n = { id, name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: pos, parameters: p };
  if (opts.sheetsAuth) n.credentials = CREDS.sheets;
  else if (opts.canvaAuth) n.credentials = CREDS.canva;
  else if (opts.headerAuth) n.credentials = CREDS.postiz;
  if (opts.onError) n.onError = opts.onError;
  if (opts.retryOnFail) {
    n.retryOnFail = true;
    n.maxTries = opts.maxTries || 3;
    n.waitBetweenTries = opts.waitBetweenTries || 2000;
  }
  return n;
}

function httpFile(id, name, pos, url) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.2,
    position: pos,
    parameters: {
      method: 'GET',
      url,
      options: { response: { response: { responseFormat: 'file', outputPropertyName: 'data' } } },
    },
  };
}

function binaryToJson(id, name, pos, destinationKey) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.moveBinaryData',
    typeVersion: 1.1,
    position: pos,
    parameters: {
      mode: 'binaryToJson',
      setAllData: false,
      sourceKey: 'data',
      destinationKey,
      options: { keepAsBase64: true },
    },
  };
}

function jsonToBinary(id, name, pos, sourceKey, destinationKey) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.moveBinaryData',
    typeVersion: 1.1,
    position: pos,
    parameters: {
      mode: 'jsonToBinary',
      convertAllData: false,
      sourceKey,
      destinationKey,
      options: { useRawData: true, fileName: 'design.html', mimeType: 'text/html' },
    },
  };
}

function writeFile(id, name, pos, fileName, dataPropertyName) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.readWriteFile',
    typeVersion: 1.1,
    position: pos,
    parameters: {
      operation: 'write',
      fileName,
      dataPropertyName: dataPropertyName || 'data',
    },
  };
}

function waitNode(id, name, pos, seconds, webhookId) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.wait',
    typeVersion: 1.1,
    position: pos,
    webhookId: webhookId || ('wait-' + id),
    parameters: { resume: 'timeInterval', amount: seconds, unit: 'seconds' },
  };
}

function executeWorkflowNode(id, name, pos, workflowId, workflowName, opts) {
  opts = opts || {};
  return {
    id,
    name,
    type: 'n8n-nodes-base.executeWorkflow',
    typeVersion: 1.2,
    position: pos,
    parameters: {
      source: 'database',
      workflowId: {
        __rl: true,
        mode: 'list',
        value: workflowId,
        cachedResultName: workflowName || '',
        cachedResultUrl: '/workflow/' + workflowId,
      },
      mode: opts.mode || 'once',
      options: { waitForSubWorkflow: opts.waitForSubWorkflow === true },
    },
  };
}

function chain(id, name, pos, text) {
  return {
    id,
    name,
    type: '@n8n/n8n-nodes-langchain.chainLlm',
    typeVersion: 1.7,
    position: pos,
    parameters: { promptType: 'define', text, batching: {} },
  };
}

function model(id, name, pos, modelName, options) {
  return {
    id,
    name,
    type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
    typeVersion: 1.3,
    position: pos,
    parameters: {
      model: { __rl: true, mode: 'id', value: modelName || 'deepseek-v4.1-flash' },
      responsesApiEnabled: false,
      options: options || {},
    },
    credentials: CREDS.opencode,
  };
}

function openRouterModel(id, name, pos, modelName, options) {
  return {
    id,
    name,
    type: '@n8n/n8n-nodes-langchain.lmChatOpenRouter',
    typeVersion: 1,
    position: pos,
    parameters: {
      model: modelName || 'anthropic/claude-sonnet-5',
      options: options || { maxTokens: 8192, temperature: 0.6 },
    },
    credentials: CREDS.openrouter,
  };
}

function anthropicModel(id, name, pos, modelName, options) {
  return {
    id,
    name,
    type: '@n8n/n8n-nodes-langchain.lmChatAnthropic',
    typeVersion: 1.6,
    position: pos,
    parameters: {
      model: { __rl: true, mode: 'id', value: modelName || 'claude-sonnet-5' },
      options: options || { maxTokensToSample: 8192, temperature: 0.6 },
    },
    credentials: CREDS.anthropic,
  };
}

function canvaNode(id, name, pos, parameters, opts) {
  opts = opts || {};
  const node = {
    id,
    name,
    type: '@canva/n8n-nodes-canva.canva',
    typeVersion: 1,
    position: pos,
    parameters,
    credentials: CREDS.canva,
  };
  if (opts.onError) node.onError = opts.onError;
  return node;
}

function connect(nodesInOrder, extra) {
  const connections = {};
  for (let i = 0; i < nodesInOrder.length - 1; i++) {
    connections[nodesInOrder[i]] = {
      main: [[{ node: nodesInOrder[i + 1], type: 'main', index: 0 }]],
    };
  }
  if (extra) Object.assign(connections, extra);
  return connections;
}

function save(file, wf) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(wf, null, 2));
  console.log('wrote ' + file);
}

const CLEAN = String.raw`function clean(s){ return String(s == null ? '' : s).replace(/[^\x20-\x7E\n]/g, ' ').split(String.fromCharCode(96)).join('').replace(/[*~]/g, '').replace(/(^|\n)#{1,6}\s+/g, '$1').replace(/[ ]+\n/g, '\n').replace(/ {2,}/g, ' ').trim(); }
function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function cut(s, n){ s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1).trim() + '...' : s; }`;

function baseSettings(extra) {
  return Object.assign({ executionOrder: 'v1', timezone: 'Asia/Jakarta' }, extra || {});
}

function gsBatch(id, name, pos, titles) {
  const qs = titles.map(function(t){ return 'ranges=' + encodeURIComponent(t + '!A:Z'); }).join('&');
  const url = '=https://sheets.googleapis.com/v4/spreadsheets/{{ $json.spreadsheetId }}/values:batchGet?' + qs;
  return httpJson(id, name, pos, 'GET', url, { sheetsAuth: true });
}

function codeExtract(id, name, pos, title, apiNode) {
  const api = apiNode || 'Read Sheets';
  const jsCode = [
    "const api = $('" + api + "').first().json;",
    "const vr = (api.valueRanges || []).find(function(v){ return String(v.range || '').indexOf('" + title + "!') === 0; });",
    "const values = (vr && vr.values) || [];",
    "if (values.length < 2) { return [{ json: {} }]; }",
    "const headers = values[0];",
    "return values.slice(1).map(function(r){ const o = {}; headers.forEach(function(h, i){ o[h] = r[i] !== undefined ? r[i] : ''; }); return { json: o }; });",
  ].join('\n');
  return codeNode(id, name, pos, jsCode);
}

module.exports = {
  SS,
  CLEAN,
  CREDS,
  CANVA,
  doc,
  sheet,
  gsRead,
  gsBatch,
  codeExtract,
  gsWrite,
  codeNode,
  manual,
  setNode,
  telegram,
  httpJson,
  httpFile,
  binaryToJson,
  jsonToBinary,
  writeFile,
  waitNode,
  executeWorkflowNode,
  chain,
  model,
  openRouterModel,
  anthropicModel,
  canvaNode,
  connect,
  save,
  baseSettings,
};

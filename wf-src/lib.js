const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'workflows');
const SS = '1qtLGya59BnofBcmxJPTbU9MtL-ahvYNd6K6pyXl5DZs';

const CREDS = {
  sheets: { googleSheetsOAuth2Api: { id: '2e88CChbWkj7F5rM', name: 'Google Sheets account' } },
  openrouter: { openRouterApi: { id: 'LAz7a5RJM1fFRn18', name: 'OpenRouter account' } },
  telegram: { telegramApi: { id: 'Z0cUAyunIqDTMyIS', name: 'Telegram account' } },
  postiz: { httpHeaderAuth: { id: 'o93Jbm4reX9EA28J', name: 'Postiz Header Auth' } },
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
  };
}

function httpJson(id, name, pos, method, url, opts) {
  opts = opts || {};
  const p = { method, url, options: { response: { response: { neverError: true, responseFormat: 'json' } } } };
  if (opts.sheetsAuth) {
    p.authentication = 'predefinedCredentialType';
    p.nodeCredentialType = 'googleSheetsOAuth2Api';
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
  else if (opts.headerAuth) n.credentials = CREDS.postiz;
  return n;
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

function model(id, name, pos, modelName) {
  return {
    id,
    name,
    type: '@n8n/n8n-nodes-langchain.lmChatOpenRouter',
    typeVersion: 1,
    position: pos,
    parameters: { model: modelName || 'openai/gpt-4o-mini', options: {} },
    credentials: CREDS.openrouter,
  };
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

const CLEAN = String.raw`function clean(s){ return String(s == null ? '' : s).replace(/[\p{Extended_Pictographic}\u200d\uFE0F]/gu, '').split(String.fromCharCode(96)).join('').replace(/[*~]/g, '').replace(/(^|\n)#{1,6}\s+/g, '$1').replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim(); }`;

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
  executeWorkflowNode,
  chain,
  model,
  connect,
  save,
  baseSettings,
};

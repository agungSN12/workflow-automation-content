const L = require('./lib');

const buildPath = [
  "const id = String((($json.query || {}).id) || '').replace(/[^A-Za-z0-9_-]/g, '');",
  "if (!id) { throw new Error('missing asset id'); }",
  "return [{ json: { path: '/home/node/.n8n-files/wf04-' + id + '.html' } }];",
].join('\n');

const nodes = [
  { id: 'ah_wh', name: 'Webhook Asset', type: 'n8n-nodes-base.webhook', typeVersion: 2.2, position: [0, 0], webhookId: 'a1b2c3d4-e5f6-4789-8abc-def012345678', parameters: { httpMethod: 'GET', path: 'wf04-asset', authentication: 'none', responseMode: 'responseNode', options: {} } },
  L.codeNode('ah_path', 'Build Path', [220, 0], buildPath),
  { id: 'ah_read', name: 'Read HTML', type: 'n8n-nodes-base.readWriteFile', typeVersion: 1.1, position: [440, 0], parameters: { operation: 'read', fileSelector: '={{ $json.path }}', options: { dataPropertyName: 'data', fileName: 'design.html', mimeType: 'text/html; charset=utf-8' } } },
  { id: 'ah_resp', name: 'Respond HTML', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.5, position: [660, 0], parameters: { respondWith: 'binary', responseDataSource: 'set', inputFieldName: 'data', options: { responseCode: 200, responseHeaders: { entries: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }] } } } },
];

const connections = {};
connections['Webhook Asset'] = { main: [[{ node: 'Build Path', type: 'main', index: 0 }]] };
connections['Build Path'] = { main: [[{ node: 'Read HTML', type: 'main', index: 0 }]] };
connections['Read HTML'] = { main: [[{ node: 'Respond HTML', type: 'main', index: 0 }]] };

L.save('04b-asset-host.json', {
  name: '04b - Design Asset Host',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 04b-asset-host');

#!/usr/bin/env node

import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const GENERATED_DIR = path.join(ROOT, 'generated');
const KEY_FILE = path.join(
  os.homedir(),
  '.config',
  'cc2image-volcengine',
  'api_key',
);
const ARK_ENDPOINT =
  process.env.VOLCENGINE_ARK_BASE_URL
  || 'https://ark.cn-beijing.volces.com/api/v3/images/generations';
const DEFAULT_MODEL =
  process.env.VOLCENGINE_IMAGE_MODEL
  || 'doubao-seedream-5-0-flash-260915';
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4178);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readRequestBody(request, limit = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, '请求内容过大');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, '请求 JSON 格式错误');
  }
}

function json(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  response.end(body);
}

async function loadApiKey() {
  const envKey = (process.env.ARK_API_KEY || process.env.VOLCENGINE_API_KEY || '')
    .replace(/\s+/g, '');
  if (envKey) return envKey;
  try {
    const fileKey = (await fs.readFile(KEY_FILE, 'utf8')).replace(/\s+/g, '');
    return fileKey || '';
  } catch {
    return '';
  }
}

function cleanText(value, maxLength = 200) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function buildMainPrompt(payload) {
  const title = cleanText(payload.title, 60);
  const subtitle = cleanText(payload.subtitle, 100);
  const badge = cleanText(payload.badge, 40);
  const audience = cleanText(payload.audience, 100);
  const tone = cleanText(payload.tone, 100);
  const styleName = cleanText(payload.styleName, 40);
  const anchor = cleanText(payload.styleAnchor, 5000);
  if (!title) throw new HttpError(400, '商品标题不能为空');
  if (!anchor) throw new HttpError(400, '风格说明不能为空');

  return `生成一张 1:1 方形中文内容商品主图，用于移动端商品卡片缩略图。商品标题是「${title}」，副标题是「${subtitle || '用更清醒的方式处理冲突'}」，角标信息是「${badge || '内容合集'}」。目标人群是「${audience || '希望改善关系与边界感的人'}」。画面只表达一个清楚的情绪或观点，让用户在缩略图中一眼看懂，文字要少而准确。

视觉风格必须遵循：${styleName}。${anchor}

构图要求：标题是绝对主视觉，放在上方或大面积留白处；标题必须清楚、完整、无错字。下方只保留一个核心隐喻或一个角色动作。副标题和角标只作为辅助，不要抢标题。画面适合闲鱼商品卡片，高对比、主体集中、留白充足，不能依赖微小文字。

只允许出现标题、副标题和角标这三组短文字，不要增加其他标签、英文、二维码、联系方式、网盘字样、价格、促销章或水印。不要拼贴多张图，不要知识长图，不要复杂流程图，不要拥挤小字，不要3D渲染，不要AI海报套话。中文必须准确可读。`;
}

async function callVolcengine(prompt, apiKey) {
  const response = await fetch(ARK_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      prompt,
      size: '2048x2048',
      watermark: false,
      response_format: 'url',
    }),
    signal: AbortSignal.timeout(180_000),
  });
  const text = await response.text();
  let result;
  try {
    result = text ? JSON.parse(text) : {};
  } catch {
    result = { message: text };
  }
  if (!response.ok || result?.error) {
    const message =
      result?.error?.message
      || result?.message
      || `火山生图接口返回 HTTP ${response.status}`;
    throw new HttpError(502, String(message).slice(0, 800));
  }
  const first = Array.isArray(result?.data) ? result.data[0] : null;
  if (!first?.url && !first?.b64_json) {
    throw new HttpError(502, '火山生图接口没有返回图片');
  }
  return first;
}

async function saveImage(image) {
  await fs.mkdir(GENERATED_DIR, { recursive: true });
  let buffer;
  let extension = '.jpg';
  if (image.b64_json) {
    buffer = Buffer.from(image.b64_json, 'base64');
  } else {
    const response = await fetch(image.url, {
      headers: { 'User-Agent': 'xianyu-content-studio/1.0' },
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) {
      throw new HttpError(502, `下载生成图片失败：HTTP ${response.status}`);
    }
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('image/png')) extension = '.png';
    if (contentType.includes('image/webp')) extension = '.webp';
    buffer = Buffer.from(await response.arrayBuffer());
  }
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50) {
    extension = '.png';
  }
  const fileName = `main-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${extension}`;
  await fs.writeFile(path.join(GENERATED_DIR, fileName), buffer);
  return `/generated/${fileName}`;
}

async function handleGenerateMain(request, response) {
  const apiKey = await loadApiKey();
  if (!apiKey) {
    throw new HttpError(
      401,
      '未找到火山方舟 API Key。请先在 cc2image-volcengine Skill 中配置密钥。',
    );
  }
  const payload = await readRequestBody(request);
  const prompt = buildMainPrompt(payload);
  const image = await callVolcengine(prompt, apiKey);
  const imageUrl = await saveImage(image);
  json(response, 200, {
    ok: true,
    imageUrl,
    model: DEFAULT_MODEL,
    prompt,
  });
}

async function serveFile(response, baseDir, relativePath) {
  const resolved = path.resolve(baseDir, `.${relativePath}`);
  if (!resolved.startsWith(`${baseDir}${path.sep}`) && resolved !== baseDir) {
    throw new HttpError(403, '禁止访问');
  }
  let stat;
  try {
    stat = await fs.stat(resolved);
  } catch {
    throw new HttpError(404, '文件不存在');
  }
  if (!stat.isFile()) throw new HttpError(404, '文件不存在');
  const extension = path.extname(resolved).toLowerCase();
  const body = await fs.readFile(resolved);
  response.writeHead(200, {
    'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
    'Content-Length': body.length,
    'Cache-Control': extension === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  response.end(body);
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', `http://${request.headers.host}`);
    if (request.method === 'GET' && url.pathname === '/api/status') {
      const apiKey = await loadApiKey();
      json(response, 200, {
        ok: true,
        keyConfigured: Boolean(apiKey),
        model: DEFAULT_MODEL,
      });
      return;
    }
    if (request.method === 'POST' && url.pathname === '/api/generate-main') {
      await handleGenerateMain(request, response);
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      throw new HttpError(405, '请求方法不支持');
    }
    if (url.pathname.startsWith('/generated/')) {
      await serveFile(response, GENERATED_DIR, url.pathname.slice('/generated'.length));
      return;
    }
    const requestPath = url.pathname === '/' ? '/index.html' : url.pathname;
    await serveFile(response, PUBLIC_DIR, requestPath);
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    console.error(error.message);
    if (!response.headersSent) {
      json(response, status, {
        ok: false,
        error: error.message || '服务器内部错误',
      });
    } else {
      response.destroy();
    }
  }
});

await fs.mkdir(GENERATED_DIR, { recursive: true });
server.listen(PORT, HOST, () => {
  console.log(`闲鱼内容工作台已启动：http://${HOST}:${PORT}`);
  console.log(`主图模型：${DEFAULT_MODEL}`);
});

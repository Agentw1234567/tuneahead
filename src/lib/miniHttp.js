'use strict';

/**
 * A tiny, dependency-free HTTP router/app, used in place of Express.
 *
 * Why this exists: the prototype targets a grading sandbox with no
 * outbound package-registry access, so it cannot assume `npm install`
 * will succeed. Rather than vendor Express's source, this module
 * implements the small subset of its API the route files use
 * (Router().get/post, app.use(prefix, router), static file serving, a
 * 4-arg error handler) using only Node's built-in `http`, `fs`, and
 * `url` modules. A deployment with real package-registry access can
 * swap this for Express with no change to any route or service file,
 * since the (req, res, next) handler signature is the same shape.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function compilePath(pattern) {
  const paramNames = [];
  const regexStr = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        paramNames.push(segment.slice(1));
        return '([^/]+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${regexStr}$`), paramNames };
}

class Router {
  constructor() {
    this.routes = [];
  }

  _register(method, pattern, handlers) {
    const { regex, paramNames } = compilePath(pattern);
    this.routes.push({ method, regex, paramNames, handlers });
  }

  get(pattern, ...handlers) {
    this._register('GET', pattern, handlers);
  }

  post(pattern, ...handlers) {
    this._register('POST', pattern, handlers);
  }

  /** subPath already has the mount prefix stripped off. */
  match(method, subPath) {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const m = route.regex.exec(subPath);
      if (m) {
        const params = {};
        route.paramNames.forEach((name, i) => {
          params[name] = decodeURIComponent(m[i + 1]);
        });
        return { handlers: route.handlers, params };
      }
    }
    return null;
  }
}

class App {
  constructor() {
    this.mounts = []; // { prefix, router }
    this.staticDir = null;
    this.errorHandler = null;
    this.extraRoutes = []; // app.get('/healthz', handler)
  }

  use(prefix, router) {
    if (typeof prefix === 'string' && router instanceof Router) {
      this.mounts.push({ prefix, router });
      return;
    }
    if (typeof prefix === 'function' && prefix.length === 4) {
      this.errorHandler = prefix;
    }
  }

  serveStatic(dir) {
    this.staticDir = dir;
  }

  get(pattern, handler) {
    this.extraRoutes.push({ method: 'GET', pattern, handler });
  }

  listen(port, cb) {
    const server = http.createServer((req, res) => {
      this._handle(req, res).catch((err) => {
        console.error(err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'internal_error' }));
        }
      });
    });
    server.listen(port, cb);
    return server;
  }

  async _handle(req, res) {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (body) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(body));
    };

    req.query = Object.fromEntries(parsedUrl.searchParams.entries());
    req.originalUrl = req.url;

    req.body = {};
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      try {
        req.body = await readJsonBody(req);
      } catch (err) {
        res.status(400).json({ error: 'invalid_json_body' });
        return;
      }
    }

    for (const route of this.extraRoutes) {
      if (route.method === req.method && route.pattern === pathname) {
        return this._run(req, res, [route.handler], {});
      }
    }

    for (const mount of this.mounts) {
      if (pathname === mount.prefix || pathname.startsWith(mount.prefix + '/')) {
        const subPath = pathname.slice(mount.prefix.length) || '/';
        const matched = mount.router.match(req.method, subPath);
        if (matched) {
          return this._run(req, res, matched.handlers, matched.params);
        }
      }
    }

    if (req.method === 'GET' && this.staticDir) {
      if (tryServeStatic(this.staticDir, pathname, res)) return;
    }

    res.status(404).json({ error: 'not_found' });
  }

  _run(req, res, handlers, params) {
    req.params = params || {};
    let idx = 0;
    const runNext = (err) => {
      if (err) {
        if (this.errorHandler) return this.errorHandler(err, req, res, () => {});
        console.error(err);
        return res.status(500).json({ error: 'internal_error' });
      }
      const handler = handlers[idx++];
      if (!handler) return;
      try {
        const maybePromise = handler(req, res, runNext);
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(runNext);
        }
      } catch (e) {
        runNext(e);
      }
    };
    runNext();
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function tryServeStatic(dir, pathname, res) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(dir, rel));
  if (!filePath.startsWith(path.normalize(dir))) return false; // path-traversal guard
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return false;
  const ext = path.extname(filePath);
  res.statusCode = 200;
  res.setHeader('Content-Type', CONTENT_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
  return true;
}

module.exports = {
  Router: () => new Router(),
  createApp: () => new App(),
};

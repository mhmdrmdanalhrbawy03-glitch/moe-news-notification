import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  extractFullArticle,
  fetchLiveNews,
  findArticleById,
  injectOpenGraphTags,
  isAllowedArticleUrl,
  resolveAbsoluteImage,
} from './lib/newsCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getRequestOrigin(req: express.Request): string {
  const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const hostHeader =
    (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ||
    req.get('host') ||
    `localhost:${PORT}`;
  const proto = protoHeader || req.protocol || 'https';
  return `${proto}://${hostHeader}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Prevent stale browser/CDN caching for live news, article extraction, and shared HTML
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  app.get('/api/live-news', async (req, res) => {
    const force = req.query.refresh === '1';
    const result = await fetchLiveNews(force);
    res.json({
      articles: result.data,
      fetchedAt: new Date(result.fetchedAt).toISOString(),
      origin: result.origin,
      count: result.data.length,
    });
  });

  app.get('/api/article-by-id/:id', async (req, res) => {
    const articleId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const article = await findArticleById(articleId);
    if (!article) {
      res.status(404).json({ error: 'الخبر غير موجود' });
      return;
    }
    res.json({ article });
  });

  app.get('/api/article', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !isAllowedArticleUrl(rawUrl)) {
      res.status(400).json({ error: 'رابط المقال غير مسموح به أو غير صالح' });
      return;
    }
    const extracted = await extractFullArticle(rawUrl);
    res.json(extracted);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');

    const serveArticleHtml = async (req: express.Request, res: express.Response, articleId: string) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      try {
        const baseHtml = fs.readFileSync(distIndexPath, 'utf-8');
        const article = await findArticleById(articleId);
        if (!article) {
          res.type('html').send(baseHtml);
          return;
        }
        const origin = getRequestOrigin(req);
        const ogHtml = injectOpenGraphTags(baseHtml, {
          title: `${article.title} | أخبار التعليم`,
          description: article.excerpt || `اقرأ التفاصيل الكاملة داخل موقع أخبار التعليم — المصدر: ${article.source}`,
          image: resolveAbsoluteImage(article.image, origin),
          url: `${origin}/news/${encodeURIComponent(article.id)}`,
          siteName: 'أخبار التعليم',
        });
        res.type('html').send(ogHtml);
      } catch {
        res.sendFile(distIndexPath);
      }
    };

    app.get('/news/:id', (req, res) => {
      void serveArticleHtml(req, res, String(req.params.id || '').trim());
    });

    app.get('/', (req, res, next) => {
      const qId = typeof req.query.article === 'string' ? req.query.article.trim() : '';
      if (qId) {
        void serveArticleHtml(req, res, qId);
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      next();
    });

    app.use(
      express.static(distDir, {
        index: 'index.html',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(distIndexPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    const serveDevArticleHtml = async (req: express.Request, res: express.Response, articleId: string) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const article = await findArticleById(articleId);
        if (!article) {
          res.type('html').send(transformed);
          return;
        }
        const origin = getRequestOrigin(req);
        const ogHtml = injectOpenGraphTags(transformed, {
          title: `${article.title} | أخبار التعليم`,
          description: article.excerpt || `اقرأ التفاصيل الكاملة داخل موقع أخبار التعليم — المصدر: ${article.source}`,
          image: resolveAbsoluteImage(article.image, origin),
          url: `${origin}/news/${encodeURIComponent(article.id)}`,
          siteName: 'أخبار التعليم',
        });
        res.type('html').send(ogHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        res.status(500).send('Internal Server Error');
      }
    };

    app.get('/news/:id', (req, res) => {
      void serveDevArticleHtml(req, res, String(req.params.id || '').trim());
    });

    app.get('/', (req, res, next) => {
      const qId = typeof req.query.article === 'string' ? req.query.article.trim() : '';
      if (qId) {
        void serveDevArticleHtml(req, res, qId);
        return;
      }
      next();
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`moe-news server running at http://localhost:${PORT}`);
    void fetchLiveNews(true);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

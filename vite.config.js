import process from 'node:process';
import { Buffer } from 'node:buffer';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

import busboy from 'busboy';
import { extractDocumentText } from './src/services/serverExtractor.js';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load server-side environment variables (without VITE_ prefix)
  // strictly within the Node.js dev server process.
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = process.env.CALENDARIFIC_API_KEY || env.CALENDARIFIC_API_KEY;

  return {
    base: '/Life_Pilot/',
    plugins: [
      react(),
      {
        name: 'lifeadmin-backend-api-proxy',
        configureServer(server) {
          // Document text extraction endpoint (PDF, DOCX, TXT, MD)
          server.middlewares.use('/api/extract', async (req, res) => {
            if (req.method !== 'POST') {
              res.statusCode = 405;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: false,
                  error: 'Method not allowed. Use POST.',
                  code: 'METHOD_NOT_ALLOWED'
                })
              );
              return;
            }

            const contentType = req.headers['content-type'] || '';
            if (!contentType.includes('multipart/form-data')) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: false,
                  error: 'Expected multipart/form-data request.',
                  code: 'INVALID_CONTENT_TYPE'
                })
              );
              return;
            }

            try {
              const bb = busboy({ headers: req.headers, limits: { fileSize: 15 * 1024 * 1024 } });
              let fileBuffer = null;
              let fileName = '';
              let limitExceeded = false;

              bb.on('file', (name, fileStream, info) => {
                fileName = info.filename || 'document';
                const chunks = [];

                fileStream.on('data', (data) => {
                  chunks.push(data);
                });

                fileStream.on('limit', () => {
                  limitExceeded = true;
                });

                fileStream.on('end', () => {
                  if (!limitExceeded) {
                    fileBuffer = Buffer.concat(chunks);
                  }
                });
              });

              bb.on('error', (err) => {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(
                  JSON.stringify({
                    success: false,
                    error: `Multipart parse error: ${err.message}`,
                    code: 'MULTIPART_ERROR'
                  })
                );
              });

              bb.on('close', async () => {
                if (limitExceeded) {
                  res.statusCode = 413;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      success: false,
                      error: 'File size exceeds the 15 MB limit.',
                      code: 'SIZE_LIMIT_EXCEEDED'
                    })
                  );
                  return;
                }

                if (!fileBuffer || fileBuffer.length === 0) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      success: false,
                      error: 'No document file was found in upload or file was empty.',
                      code: 'EMPTY_FILE'
                    })
                  );
                  return;
                }

                const result = await extractDocumentText(fileBuffer, fileName);
                res.statusCode = result.success ? 200 : 422;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(result));
              });

              req.pipe(bb);
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: false,
                  error: err.message || 'Server extraction error.',
                  code: 'SERVER_ERROR'
                })
              );
            }
          });

          // Calendarific secure API proxy
          server.middlewares.use('/api/calendarific', async (req, res) => {
            const parsedUrl = new URL(req.url, 'http://localhost');
            const country = parsedUrl.searchParams.get('country') || 'IN';
            const year = parsedUrl.searchParams.get('year') || String(new Date().getFullYear());

            if (!apiKey) {
              res.statusCode = 401;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  meta: {
                    code: 401,
                    error_type: 'missing_api_key',
                    error_detail:
                      'Calendarific API key is not configured. Please set CALENDARIFIC_API_KEY in .env.local.'
                  },
                  response: { holidays: [] }
                })
              );
              return;
            }

            try {
              const targetUrl = `https://calendarific.com/api/v2/holidays?api_key=${encodeURIComponent(
                apiKey
              )}&country=${encodeURIComponent(country)}&year=${encodeURIComponent(year)}`;
              const apiResponse = await fetch(targetUrl);
              const data = await apiResponse.json();

              res.statusCode = apiResponse.status;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(data));
            } catch {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  meta: {
                    code: 502,
                    error_type: 'proxy_network_error',
                    error_detail: 'Unable to connect to Calendarific API from development proxy.'
                  },
                  response: { holidays: [] }
                })
              );
            }
          });
        }
      }
    ]
  };
});

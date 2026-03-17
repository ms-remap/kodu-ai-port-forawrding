const express = require('express');
const http = require('http');
const path = require('path');

const app = express();

const LLM_HOST = '172.17.0.1';
const LLM_PORT = process.env.LLM_PORT || 2146;

// Parse all request bodies as raw buffer
app.use(express.raw({ type: '*/*' }));

// -----------------------------
// Serve frontend files
// -----------------------------
app.use(express.static(path.join(__dirname, 'public')));

// -----------------------------
// API Proxy
// -----------------------------
app.all('/api/*', (req, res) => {

  // Validate JSON if content-type is JSON
  if (req.headers['content-type']?.includes('application/json') && req.body?.length) {
    try {
      JSON.parse(req.body.toString());
    } catch (err) {
      return res.status(400).json({
        error: 'Invalid JSON',
        details: err.message
      });
    }
  }

  const options = {
    hostname: LLM_HOST,
    port: LLM_PORT,
    path: req.originalUrl.replace(/^\/api/, ''), // remove /api prefix
    method: req.method,
    headers: req.headers
  };

  const proxyReq = http.request(options, proxyRes => {

    res.writeHead(proxyRes.statusCode, proxyRes.headers);

    proxyRes.on('data', chunk => {
      res.write(chunk);
    });

    proxyRes.on('end', () => {
      res.end();
    });

  });

  proxyReq.on('error', err => {
    console.error('Proxy request error:', err);

    res.status(500).json({
      error: 'Proxy request failed',
      details: err.message
    });
  });

  // forward body
  if (req.body?.length) {
    proxyReq.write(req.body);
  }

  proxyReq.end();

});

// -----------------------------
// Fallback for SPA routing
// -----------------------------
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// -----------------------------
// Start server
// -----------------------------
app.listen(3000, () => {
  console.log('Frontend + Proxy running on http://localhost:3000');
});

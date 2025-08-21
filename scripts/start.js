#!/usr/bin/env node

/**
 * Start script for Universal AI MCP Server
 * This script can be run with: npm start
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('===========================================');
console.log('Starting Universal AI MCP Server v3.0');
console.log('===========================================');
console.log('');

const serverPath = path.join(__dirname, '..', 'dist', 'index.js');

const server = spawn('node', [serverPath], {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..')
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

server.on('exit', (code) => {
  process.exit(code);
});
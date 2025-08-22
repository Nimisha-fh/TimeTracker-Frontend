#!/usr/bin/env node

const { exec } = require('child_process');
const net = require('net');

function checkPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.once('close', () => {
        resolve(true);
      });
      server.close();
    });
    server.on('error', () => {
      resolve(false);
    });
  });
}

async function ensurePortAndStart() {
  const port = 8082;
  const isPortAvailable = await checkPort(port);
  
  if (!isPortAvailable) {
    console.log(`Port ${port} is in use. Killing processes...`);
    
    // Kill processes on port 8082
    exec(`netstat -ano | findstr :${port}`, (error, stdout) => {
      if (stdout) {
        const lines = stdout.split('\n');
        lines.forEach(line => {
          const parts = line.trim().split(/\s+/);
          if (parts.length > 4) {
            const pid = parts[4];
            if (pid && pid !== 'PID') {
              console.log(`Killing process ${pid}...`);
              exec(`taskkill /PID ${pid} /F`, (killError) => {
                if (killError) {
                  console.log(`Failed to kill process ${pid}:`, killError.message);
                } else {
                  console.log(`Successfully killed process ${pid}`);
                }
              });
            }
          }
        });
      }
    });
    
    // Wait a bit then start Metro
    setTimeout(() => {
      console.log('Starting Metro bundler...');
      exec('yarn start --port 8082', (error, stdout, stderr) => {
        if (error) {
          console.error('Error starting Metro:', error);
          return;
        }
        console.log(stdout);
        if (stderr) console.error(stderr);
      });
    }, 2000);
  } else {
    console.log(`Port ${port} is available. Starting Metro bundler...`);
    exec('yarn start --port 8082', (error, stdout, stderr) => {
      if (error) {
        console.error('Error starting Metro:', error);
        return;
      }
      console.log(stdout);
      if (stderr) console.error(stderr);
    });
  }
}

ensurePortAndStart();



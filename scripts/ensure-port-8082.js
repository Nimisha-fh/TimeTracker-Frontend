#!/usr/bin/env node

const { execSync } = require('child_process');
const net = require('net');

/**
 * 🔥 PORT 8082 ENFORCER: Ensures Metro bundler always runs on port 8082
 * This script kills any process using port 8082 before starting Metro
 */

const PORT = 8082;

function isPortInUse(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.once('close', () => {
        resolve(false);
      });
      server.close();
    });
    server.on('error', () => {
      resolve(true);
    });
  });
}

function killProcessOnPort(port) {
  try {
    // Windows command to find and kill process on port
    const findCmd = `netstat -ano | findstr :${port}`;
    const output = execSync(findCmd, { encoding: 'utf8' });
    
    if (output.trim()) {
      const lines = output.trim().split('\n');
      for (const line of lines) {
        if (line.includes('LISTENING')) {
          const parts = line.trim().split(/\s+/);
          const pid = parts[parts.length - 1];
          
          if (pid && !isNaN(pid)) {
            console.log(`🔥 Killing process ${pid} using port ${port}...`);
            execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
            console.log(`✅ Process ${pid} killed successfully`);
          }
        }
      }
    }
  } catch (error) {
    console.log(`ℹ️ No process found on port ${port} or already killed`);
  }
}

async function ensurePort8082() {
  console.log(`🔍 Checking if port ${PORT} is available...`);
  
  const portInUse = await isPortInUse(PORT);
  
  if (portInUse) {
    console.log(`⚠️ Port ${PORT} is in use. Attempting to kill the process...`);
    killProcessOnPort(PORT);
    
    // Wait a moment for the process to be killed
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Check again
    const stillInUse = await isPortInUse(PORT);
    if (stillInUse) {
      console.error(`❌ Failed to free port ${PORT}. Please manually kill the process.`);
      process.exit(1);
    }
  }
  
  console.log(`✅ Port ${PORT} is available for Metro bundler`);
}

// Run the port check
ensurePort8082().catch(console.error);



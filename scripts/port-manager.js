#!/usr/bin/env node

const net = require('net');
const { exec } = require('child_process');

// Function to find an available port
function findAvailablePort(startPort = 3000) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    
    server.listen(startPort, () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        // Try next port
        findAvailablePort(startPort + 1).then(resolve).catch(reject);
      } else {
        reject(err);
      }
    });
  });
}

// Function to kill processes on a specific port
function killProcessOnPort(port) {
  return new Promise((resolve, reject) => {
    exec(`lsof -ti:${port}`, (error, stdout) => {
      if (stdout.trim()) {
        const pids = stdout.trim().split('\n');
        console.log(`Killing processes on port ${port}:`, pids);
        
        pids.forEach(pid => {
          exec(`kill -9 ${pid}`, (killError) => {
            if (killError) {
              console.error(`Failed to kill process ${pid}:`, killError);
            } else {
              console.log(`Killed process ${pid}`);
            }
          });
        });
        
        setTimeout(resolve, 1000); // Wait for processes to be killed
      } else {
        resolve();
      }
    });
  });
}

// Main function
async function main() {
  const command = process.argv[2];
  const port = parseInt(process.argv[3]) || 3000;
  
  switch (command) {
    case 'find':
      try {
        const availablePort = await findAvailablePort(port);
        console.log(`✅ Available port found: ${availablePort}`);
        process.exit(0);
      } catch (error) {
        console.error('❌ No available ports found:', error.message);
        process.exit(1);
      }
      break;
      
    case 'kill':
      try {
        await killProcessOnPort(port);
        console.log(`✅ Processes on port ${port} have been terminated`);
        process.exit(0);
      } catch (error) {
        console.error('❌ Failed to kill processes:', error.message);
        process.exit(1);
      }
      break;
      
    case 'clean':
      try {
        // Kill processes on common development ports
        const ports = [3000, 3001, 3002, 3003, 3004, 3005];
        for (const p of ports) {
          await killProcessOnPort(p);
        }
        console.log('✅ Cleaned up all development ports');
        process.exit(0);
      } catch (error) {
        console.error('❌ Failed to clean ports:', error.message);
        process.exit(1);
      }
      break;
      
    default:
      console.log(`
🔧 Port Manager for Converso Messenger

Usage:
  node scripts/port-manager.js <command> [port]

Commands:
  find [port]    - Find an available port starting from the specified port
  kill [port]    - Kill all processes running on the specified port
  clean          - Kill processes on common development ports (3000-3005)

Examples:
  node scripts/port-manager.js find 3000
  node scripts/port-manager.js kill 3000
  node scripts/port-manager.js clean
      `);
      process.exit(0);
  }
}

main().catch(console.error);

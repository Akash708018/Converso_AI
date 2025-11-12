const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");
const SocketServer = require("./socket/index.js");
const net = require("net");

const dev = process.env.NODE_ENV !== "production";
const hostname = "localhost";
const defaultPort = process.env.PORT || 3000;

// Function to find an available port
function findAvailablePort(startPort) {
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

async function startServer() {
  try {
    // Find an available port first
    const port = await findAvailablePort(defaultPort);
    const app = next({ dev, hostname, port });
    const handle = app.getRequestHandler();

    await app.prepare();
    
    const httpServer = createServer(async (req, res) => {
      try {
        const parsedUrl = parse(req.url, true);
        await handle(req, res, parsedUrl);
      } catch (err) {
        console.error("Error occurred handling", req.url, err);
        res.statusCode = 500;
        res.end("internal server error");
      }
    });

    const socketServer = new SocketServer(httpServer);
    const server = socketServer.getServer();

    server.listen(port, (err) => {
      if (err) throw err;
      console.log(`🚀 Server ready on http://${hostname}:${port}`);
      console.log(`🔌 Socket.IO server initialized`);
      
      // Update environment variable for client-side connections
      process.env.NEXT_PUBLIC_SERVER_PORT = port.toString();
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();
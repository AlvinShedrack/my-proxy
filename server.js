const express = require("express");
const http = require("http");
const net = require("net");
const url = require("url");
const os = require("os");

const app = express();

const WEB_PORT = process.env.WEB_PORT || 3000;
const PROXY_PORT = process.env.PROXY_PORT || 8964;

const PROXY_USERNAME = process.env.PROXY_USERNAME || "admin";
const PROXY_PASSWORD = process.env.PROXY_PASSWORD || "1234";

app.use(express.static("public"));

function getLocalIpAddresses() {
  const interfaces = os.networkInterfaces();
  const results = [];

  Object.keys(interfaces).forEach((name) => {
    interfaces[name].forEach((info) => {
      if (info.family === "IPv4" && !info.internal) {
        results.push({
          name,
          address: info.address
        });
      }
    });
  });

  return results;
}

app.get("/api/status", (req, res) => {
  res.json({
    webPort: WEB_PORT,
    proxyPort: PROXY_PORT,
    username: PROXY_USERNAME,
    password: PROXY_PASSWORD,
    addresses: getLocalIpAddresses()
  });
});

function isAuthorized(req) {
  const authHeader = req.headers["proxy-authorization"];

  if (!authHeader) {
    return false;
  }

  const parts = authHeader.split(" ");

  if (parts.length !== 2 || parts[0] !== "Basic") {
    return false;
  }

  const decoded = Buffer.from(parts[1], "base64").toString();
  const [username, password] = decoded.split(":");

  return username === PROXY_USERNAME && password === PROXY_PASSWORD;
}

function sendAuthRequired(res) {
  res.writeHead(407, {
    "Proxy-Authenticate": 'Basic realm="Secure Proxy"',
    "Content-Type": "text/plain"
  });

  res.end("Proxy authentication required");
}

const proxyServer = http.createServer();

proxyServer.on("request", (req, res) => {
  if (!isAuthorized(req)) {
    return sendAuthRequired(res);
  }

  const parsedUrl = url.parse(req.url);

  const options = {
    hostname: parsedUrl.hostname,
    port: parsedUrl.port || 80,
    path: parsedUrl.path,
    method: req.method,
    headers: req.headers
  };

  delete options.headers["proxy-authorization"];
  delete options.headers["proxy-connection"];

  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on("error", () => {
    res.writeHead(502, {
      "Content-Type": "text/plain"
    });
    res.end("Proxy request failed");
  });

  req.pipe(proxyReq);
});

proxyServer.on("connect", (req, clientSocket, head) => {
  if (!isAuthorized(req)) {
    clientSocket.write(
      "HTTP/1.1 407 Proxy Authentication Required\r\n" +
      'Proxy-Authenticate: Basic realm="Secure Proxy"\r\n' +
      "\r\n"
    );
    clientSocket.destroy();
    return;
  }

  const [host, port] = req.url.split(":");

  const serverSocket = net.connect(port || 443, host, () => {
    clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    serverSocket.write(head);
    serverSocket.pipe(clientSocket);
    clientSocket.pipe(serverSocket);
  });

  serverSocket.on("error", () => {
    clientSocket.write("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    clientSocket.destroy();
  });
});

proxyServer.listen(PROXY_PORT, "0.0.0.0", () => {
  console.log(`Proxy server running on port ${PROXY_PORT}`);
  console.log(`Username: ${PROXY_USERNAME}`);
  console.log(`Password: ${PROXY_PASSWORD}`);
});

app.listen(WEB_PORT, "0.0.0.0", () => {
  console.log(`PWA running on http://localhost:${WEB_PORT}`);
});
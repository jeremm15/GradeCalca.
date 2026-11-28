import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HARDWARE_API_KEY = process.env.HARDWARE_API_KEY || 'room101-dev-hardware-key';
const ESP32_TIMEOUT_MS = 30_000;
const CAMERA_TIMEOUT_MS = 45_000;

interface SensorPacket {
  temperature: number;
  humidity: number;
  noiseLevel: number;
  deviceId: string;
  recordedAt: string;
}

interface PendingDeviceCommands {
  automationEnabled: boolean;
  lightsState: boolean;
  lightsMode: 'auto' | 'manual';
  fanState: boolean;
  fanMode: 'auto' | 'manual';
  acState: boolean;
  acMode: 'auto' | 'manual';
  updatedAt: string;
}

interface HardwareBridgeState {
  esp32Connected: boolean;
  lastSeen: string | null;
  lastError: string;
  firmwareVersion: string;
  ipAddress: string;
  cameraBridgeConnected: boolean;
  cameraLastSeen: string | null;
  latestReading: SensorPacket | null;
  pendingCommands: PendingDeviceCommands;
}

const bridgeState: HardwareBridgeState = {
  esp32Connected: false,
  lastSeen: null,
  lastError: 'Awaiting initial ESP32 telemetry or heartbeat packet.',
  firmwareVersion: 'Not reported',
  ipAddress: 'Unavailable',
  cameraBridgeConnected: false,
  cameraLastSeen: null,
  latestReading: null,
  pendingCommands: {
    automationEnabled: true,
    lightsState: false,
    lightsMode: 'auto',
    fanState: false,
    fanMode: 'auto',
    acState: false,
    acMode: 'auto',
    updatedAt: new Date().toISOString(),
  },
};

const sseClients = new Set<Response>();

function broadcastEvent(event: string, data: unknown) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

function refreshConnectivityTimeouts() {
  const now = Date.now();
  let changed = false;

  if (bridgeState.esp32Connected && bridgeState.lastSeen) {
    const elapsed = now - new Date(bridgeState.lastSeen).getTime();
    if (elapsed > ESP32_TIMEOUT_MS) {
      bridgeState.esp32Connected = false;
      bridgeState.lastError = `ESP32 heartbeat timeout (${Math.round(elapsed / 1000)}s since last packet).`;
      changed = true;
    }
  }

  if (bridgeState.cameraBridgeConnected && bridgeState.cameraLastSeen) {
    const elapsedCam = now - new Date(bridgeState.cameraLastSeen).getTime();
    if (elapsedCam > CAMERA_TIMEOUT_MS) {
      bridgeState.cameraBridgeConnected = false;
      changed = true;
    }
  }

  if (changed) {
    broadcastEvent('status', getPublicHardwareStatus());
  }
}

setInterval(refreshConnectivityTimeouts, 5000);

function getPublicHardwareStatus() {
  refreshConnectivityTimeouts();
  return {
    esp32Connected: bridgeState.esp32Connected,
    lastSeen: bridgeState.lastSeen,
    lastError: bridgeState.lastError,
    firmwareVersion: bridgeState.firmwareVersion,
    ipAddress: bridgeState.ipAddress,
    cameraBridgeConnected: bridgeState.cameraBridgeConnected,
    cameraLastSeen: bridgeState.cameraLastSeen,
    latestReading: bridgeState.esp32Connected ? bridgeState.latestReading : null,
    pendingCommands: bridgeState.pendingCommands,
  };
}

function requireHardwareKey(req: Request, res: Response, next: NextFunction) {
  const provided =
    req.header('x-hardware-key') ||
    (typeof req.query.apiKey === 'string' ? req.query.apiKey : '');
  if (!provided || provided !== HARDWARE_API_KEY) {
    bridgeState.lastError = `Unauthorized hardware request rejected from ${req.ip || 'unknown'} at ${new Date().toISOString()}`;
    broadcastEvent('status', getPublicHardwareStatus());
    res.status(401).json({ error: 'Invalid or missing x-hardware-key header.' });
    return;
  }
  next();
}

async function verifyFirebaseUser(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.header('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Missing Firebase authorization token.' });
    return;
  }

  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      res.status(503).json({ error: 'Firebase configuration missing.' });
      return;
    }
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { apiKey?: string };
    if (!firebaseConfig.apiKey) {
      res.status(503).json({ error: 'Firebase API key missing.' });
      return;
    }

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
      return;
    }

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    if (!user || !user.emailVerified) {
      res.status(403).json({ error: 'Verified Firebase user required.' });
      return;
    }

    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(500).json({ error: 'Failed to verify user session.' });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'room101-bridge', timestamp: new Date().toISOString() });
  });

  app.get('/api/hardware/status', (_req, res) => {
    res.json(getPublicHardwareStatus());
  });

  app.get('/api/hardware/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: status\ndata: ${JSON.stringify(getPublicHardwareStatus())}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 15_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.post('/api/hardware/heartbeat', requireHardwareKey, (req, res) => {
    const body = (req.body || {}) as {
      deviceType?: 'esp32' | 'python_camera';
      firmwareVersion?: string;
      ipAddress?: string;
    };
    const nowIso = new Date().toISOString();

    if (body.deviceType === 'python_camera') {
      bridgeState.cameraBridgeConnected = true;
      bridgeState.cameraLastSeen = nowIso;
    } else {
      bridgeState.esp32Connected = true;
      bridgeState.lastSeen = nowIso;
      bridgeState.lastError = '';
      if (typeof body.firmwareVersion === 'string' && body.firmwareVersion.trim()) {
        bridgeState.firmwareVersion = body.firmwareVersion.trim().slice(0, 40);
      }
      if (typeof body.ipAddress === 'string' && body.ipAddress.trim()) {
        bridgeState.ipAddress = body.ipAddress.trim().slice(0, 64);
      } else if (req.ip) {
        bridgeState.ipAddress = req.ip;
      }
    }

    const status = getPublicHardwareStatus();
    broadcastEvent('status', status);
    res.json({ ok: true, status });
  });

  app.post('/api/hardware/telemetry', requireHardwareKey, (req, res) => {
    const body = (req.body || {}) as {
      temperature?: unknown;
      humidity?: unknown;
      noiseLevel?: unknown;
      deviceId?: unknown;
      firmwareVersion?: unknown;
      error?: unknown;
    };

    if (typeof body.error === 'string' && body.error.trim()) {
      bridgeState.lastError = body.error.trim().slice(0, 240);
      bridgeState.lastSeen = new Date().toISOString();
      bridgeState.esp32Connected = true;
      broadcastEvent('status', getPublicHardwareStatus());
      res.status(200).json({ ok: true, warning: bridgeState.lastError });
      return;
    }

    const temperature = Number(body.temperature);
    const humidity = Number(body.humidity);
    const noiseLevel = Number(body.noiseLevel);

    if (
      !Number.isFinite(temperature) ||
      temperature < -20 ||
      temperature > 80 ||
      !Number.isFinite(humidity) ||
      humidity < 0 ||
      humidity > 100 ||
      !Number.isFinite(noiseLevel) ||
      noiseLevel < 0 ||
      noiseLevel > 150
    ) {
      bridgeState.lastError = 'Malformed telemetry payload received from ESP32.';
      broadcastEvent('status', getPublicHardwareStatus());
      res.status(400).json({ error: 'Invalid temperature, humidity, or noiseLevel range.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const packet: SensorPacket = {
      temperature: Number(temperature.toFixed(1)),
      humidity: Number(humidity.toFixed(1)),
      noiseLevel: Number(noiseLevel.toFixed(1)),
      deviceId:
        typeof body.deviceId === 'string' && body.deviceId.trim()
          ? body.deviceId.trim().slice(0, 64)
          : 'esp32-room101',
      recordedAt: nowIso,
    };

    bridgeState.esp32Connected = true;
    bridgeState.lastSeen = nowIso;
    bridgeState.lastError = '';
    if (typeof body.firmwareVersion === 'string' && body.firmwareVersion.trim()) {
      bridgeState.firmwareVersion = body.firmwareVersion.trim().slice(0, 40);
    }
    if (req.ip) {
      bridgeState.ipAddress = req.ip;
    }
    bridgeState.latestReading = packet;

    broadcastEvent('telemetry', packet);
    broadcastEvent('status', getPublicHardwareStatus());
    res.json({ ok: true, packet, commands: bridgeState.pendingCommands });
  });

  app.post('/api/hardware/attendance', requireHardwareKey, (req, res) => {
    const body = (req.body || {}) as {
      qrPayload?: unknown;
      personId?: unknown;
      personType?: unknown;
    };

    const qrPayload =
      typeof body.qrPayload === 'string' ? body.qrPayload.trim().slice(0, 128) : '';
    const personId =
      typeof body.personId === 'string' ? body.personId.trim().slice(0, 64) : '';
    const personType =
      body.personType === 'teacher' || body.personType === 'student'
        ? body.personType
        : undefined;

    if (!qrPayload && !personId) {
      res.status(400).json({ error: 'qrPayload or personId is required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    bridgeState.cameraBridgeConnected = true;
    bridgeState.cameraLastSeen = nowIso;

    const scanEvent = {
      qrPayload,
      personId,
      personType,
      source: 'python_bridge' as const,
      scannedAt: nowIso,
    };

    broadcastEvent('qr_scan', scanEvent);
    broadcastEvent('status', getPublicHardwareStatus());
    res.json({ ok: true, scanEvent });
  });

  app.get('/api/hardware/commands', requireHardwareKey, (req, res) => {
    const nowIso = new Date().toISOString();
    bridgeState.esp32Connected = true;
    bridgeState.lastSeen = nowIso;
    bridgeState.lastError = '';
    if (req.ip) {
      bridgeState.ipAddress = req.ip;
    }
    broadcastEvent('status', getPublicHardwareStatus());
    res.json(bridgeState.pendingCommands);
  });

  app.post('/api/hardware/commands/sync', verifyFirebaseUser, (req, res) => {
    const body = (req.body || {}) as Partial<PendingDeviceCommands>;
    bridgeState.pendingCommands = {
      automationEnabled: Boolean(body.automationEnabled),
      lightsState: Boolean(body.lightsState),
      lightsMode: body.lightsMode === 'manual' ? 'manual' : 'auto',
      fanState: Boolean(body.fanState),
      fanMode: body.fanMode === 'manual' ? 'manual' : 'auto',
      acState: Boolean(body.acState),
      acMode: body.acMode === 'manual' ? 'manual' : 'auto',
      updatedAt: new Date().toISOString(),
    };
    broadcastEvent('commands', bridgeState.pendingCommands);
    res.json({ ok: true, commands: bridgeState.pendingCommands });
  });

  app.get('/api/hardware/integration-config', verifyFirebaseUser, (req, res) => {
    const host = req.get('host') || `localhost:${PORT}`;
    const protocol = req.get('x-forwarded-proto') || req.protocol || 'https';
    const baseUrl = process.env.APP_URL || `${protocol}://${host}`;
    res.json({
      baseUrl,
      endpoints: {
        telemetry: `${baseUrl}/api/hardware/telemetry`,
        heartbeat: `${baseUrl}/api/hardware/heartbeat`,
        commands: `${baseUrl}/api/hardware/commands`,
        attendance: `${baseUrl}/api/hardware/attendance`,
      },
      headerName: 'x-hardware-key',
      keyConfigured: Boolean(process.env.HARDWARE_API_KEY),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ROOM 101 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ROOM 101 server:', err);
  process.exit(1);
});

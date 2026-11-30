import http from 'node:http';

/**
 * The external gateways, played by a loopback server.
 *
 * The routes these suites cover call out — a command goes to a tracker gateway,
 * a partner's token and inventory come from Flespi — and nothing in CI holds a
 * real credential. The stub answers the requests those clients make, in the
 * shapes the real services use, so the routes run end to end and the response
 * check sees what they actually send back.
 */

export const GOOD_FLESPI_TOKEN = 'flespi-good-token-0123456789';

const FLESPI_CHANNEL = { id: 11, name: 'Main channel', protocol_name: 'teltonika' };
export const FLESPI_DEVICE = {
  id: 501,
  channel_id: 11,
  name: 'Truck tracker',
  device_type_name: 'FMB920',
  configuration: { ident: '358000000000501', phone: '+46700000501' },
};

export interface GatewayStub {
  url: string;
  commands: unknown[];
  close: () => Promise<void>;
}

function send(res: http.ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(body));
}

export async function startGatewayStub(): Promise<GatewayStub> {
  const commands: unknown[] = [];

  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk as Buffer));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');

      if (req.method === 'POST' && req.url === '/command') {
        commands.push(JSON.parse(body));
        return send(res, 200, { id: `gw-${commands.length}` });
      }

      if (req.method === 'GET' && req.url?.startsWith('/gw/')) {
        if (req.headers.authorization !== `FlespiToken ${GOOD_FLESPI_TOKEN}`) {
          return send(res, 401, { errors: [{ code: 401, reason: 'Token is invalid' }] });
        }
        if (req.url === '/gw/channels/all') return send(res, 200, { result: [FLESPI_CHANNEL] });
        if (req.url === '/gw/devices/all') return send(res, 200, { result: [FLESPI_DEVICE] });
      }

      send(res, 404, { errors: [{ reason: `No stub for ${req.method} ${req.url}` }] });
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = address && typeof address === 'object' ? address.port : 0;

  return {
    url: `http://127.0.0.1:${port}`,
    commands,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const crypto = require('crypto');

const BASE = process.env.TUYA_BASE_URL || 'https://openapi.tuyaeu.com';
const ACCESS_ID = process.env.TUYA_ACCESS_ID;
const ACCESS_SECRET = process.env.TUYA_ACCESS_SECRET;

function sha256(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

async function tuyaRequest(method, path, token) {
  const t = Date.now().toString();
  const nonce = crypto.randomUUID();
  const contentHash = sha256('');
  const stringToSign = [method, contentHash, '', path].join('\n');
  const signStr = ACCESS_ID + (token || '') + t + nonce + stringToSign;
  const sign = crypto.createHmac('sha256', ACCESS_SECRET).update(signStr).digest('hex').toUpperCase();
  const headers = {
    client_id: ACCESS_ID,
    sign,
    t,
    nonce,
    sign_method: 'HMAC-SHA256',
  };
  if (token) headers.access_token = token;
  const res = await fetch(BASE + path, { method, headers });
  return res.json();
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const pin = process.env.DASHBOARD_PIN;
  if (pin && req.headers['x-dashboard-pin'] !== pin) {
    return res.status(401).json({ error: 'PIN' });
  }
  if (!ACCESS_ID || !ACCESS_SECRET) {
    return res.status(500).json({ error: 'Липсват TUYA_ACCESS_ID / TUYA_ACCESS_SECRET във Vercel Environment Variables' });
  }
  try {
    const tokenRes = await tuyaRequest('GET', '/v1.0/token?grant_type=1');
    if (!tokenRes.success) return res.status(502).json({ error: 'Tuya token: ' + (tokenRes.msg || tokenRes.code) });
    const token = tokenRes.result.access_token;
    const devRes = await tuyaRequest('GET', '/v1.0/iot-01/associated-users/devices?size=100', token);
    if (!devRes.success) return res.status(502).json({ error: 'Tuya devices: ' + (devRes.msg || devRes.code) });
    let all = devRes.result.devices || [];
    const gateways = all.filter(d => ['wg2','wg','gateway'].includes(d.category) || /gateway/i.test(d.name || ''));
    for (const gw of gateways) {
      try {
        const sub = await tuyaRequest('GET', `/v1.0/devices/${gw.id}/sub-devices`, token);
        if (sub.success && Array.isArray(sub.result)) all = all.concat(sub.result);
      } catch (e) {}
    }
    const extra = (process.env.TUYA_EXTRA_DEVICE_IDS || '').split(',').map(x => x.trim()).filter(Boolean);
    for (const id of extra) {
      try {
        const info = await tuyaRequest('GET', `/v1.0/iot-03/devices/${id}`, token);
        const status = await tuyaRequest('GET', `/v1.0/iot-03/devices/${id}/status`, token);
        if (info.success) all.push({ ...info.result, status: status.success ? status.result : [] });
      } catch (e) {}
    }
    const seen = new Set();
    all = all.filter(d => !seen.has(d.id) && seen.add(d.id));
    // Някои устройства (напр. IR дистанционно със сензори) идват с празен
    // status в списъка, макар приложението да показва температура/влажност.
    // За тях пробваме други endpoint-и; грешка там не чупи целия списък.
    for (const d of all) {
      if (d.status && d.status.length) continue;
      const candidates = [
        ['iot03-status', `/v1.0/iot-03/devices/${d.id}/status`],
        ['device-status', `/v1.0/devices/${d.id}/status`],
        ['shadow', `/v2.0/cloud/thing/${d.id}/shadow/properties`],
        ['specifications', `/v1.0/devices/${d.id}/specifications`],
      ];
      for (const [label, path] of candidates) {
        try {
          const r = await tuyaRequest('GET', path, token);
          let entries = [];
          if (r.success && Array.isArray(r.result)) entries = r.result;
          else if (r.success && r.result && Array.isArray(r.result.properties)) entries = r.result.properties;
          else if (r.success && r.result && Array.isArray(r.result.status)) entries = r.result.status;
          // specifications описва кодовете, но не носи текущи стойности.
          if (label !== 'specifications' && entries.length && (!d.status || !d.status.length)) {
            d.status = entries.filter(e => e.code && e.value !== undefined).map(e => ({ code: e.code, value: e.value }));
          }
        } catch (e) {}
      }
    }
    const devices = all.map(d => ({
      id: d.id,
      name: d.name,
      online: d.online,
      category: d.category,
      status: d.status || [],
    }));
    res.json({ devices });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

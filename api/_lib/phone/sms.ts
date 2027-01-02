import { isProduction } from '../kyc/index.js';
import { maskPhone } from './number.js';

// Pluggable SMS sender for phone verification codes.
//   SMS_PROVIDER=console  development: the code is written to the server log
//                         (and returned to the app outside production)
//   SMS_PROVIDER=unisms   UniSMS (https://unismsapi.com), Philippine numbers only
//   SMS_PROVIDER=http     a telco SMS API or a self-hosted GSM modem gateway
//                         (Gammu/Kannel/an Android SMS gateway) behind one HTTP call
// Production refuses to run with the console sender or none at all (fail
// closed), and numbers verified through the console sender never count there.

export interface SmsSender {
  id: 'console' | 'http' | 'unisms';
  send(toE164: string, text: string): Promise<void>;
}

export const consoleSender: SmsSender = {
  id: 'console',
  async send(to, text) {
    console.info(JSON.stringify({ tag: 'sms-console', to: maskPhone(to), text }));
  },
};

// POST { to, text } as JSON to SMS_GATEWAY_URL with "Authorization: Bearer
// SMS_GATEWAY_TOKEN". Adapt a specific telco or modem gateway behind that
// contract (or add a sender here) without touching the endpoints.
export function httpSender(url: string, token: string, fetchImpl: typeof fetch = fetch): SmsSender {
  return {
    id: 'http',
    async send(to, text) {
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ to, text }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`sms_gateway_${res.status}`);
    },
  };
}

// UniSMS only delivers the text: the code is made and checked here, as with any sender.
// The API key is the Basic auth username, with an empty password.
export function unismsSender(key: string, senderId: string, fetchImpl: typeof fetch = fetch): SmsSender {
  return {
    id: 'unisms',
    async send(to, text) {
      if (!/^\+639\d{9}$/.test(to)) throw new Error('unisms_not_a_philippine_mobile');
      const res = await fetchImpl('https://unismsapi.com/api/sms', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Basic ${Buffer.from(`${key}:`).toString('base64')}` },
        body: JSON.stringify({ recipient: to, content: text, sender_id: senderId }),
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      // The reply repeats the number and the code, so it is never put in an error or log.
      const reply = await res.text();
      if (!res.ok) throw new Error(/insufficient credits/i.test(reply) ? 'unisms_no_credits' : `unisms_${res.status}`);
      let status: unknown;
      try {
        status = (JSON.parse(reply) as { message?: { status?: unknown } }).message?.status;
      } catch {
        /* handled below */
      }
      // "pending" is the normal answer: UniSMS has the text and is sending it.
      if (typeof status !== 'string' || status === 'failed') throw new Error('unisms_not_accepted');
    },
  };
}

type Env = Record<string, string | undefined>;

// The configured sender, or null when SMS is unavailable in this environment.
export function smsSender(env: Env = process.env): SmsSender | null {
  const id = (env.SMS_PROVIDER || (isProduction(env) ? '' : 'console')).trim();
  if (id === 'http') {
    if (!env.SMS_GATEWAY_URL || !env.SMS_GATEWAY_TOKEN) return null;
    return httpSender(env.SMS_GATEWAY_URL, env.SMS_GATEWAY_TOKEN);
  }
  if (id === 'unisms') {
    if (!env.UNISMS_API_KEY || !env.UNISMS_SENDER_ID) return null;
    return unismsSender(env.UNISMS_API_KEY.trim(), env.UNISMS_SENDER_ID.trim());
  }
  if (id === 'console') return isProduction(env) ? null : consoleSender;
  return null;
}

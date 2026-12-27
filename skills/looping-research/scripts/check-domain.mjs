#!/usr/bin/env node
// Is an internet domain name still free? Asks the registry itself (RDAP), not a guess.
// Usage: node check-domain.mjs <domain> [...]     exit 0: all free, 1: one is taken, 2: could not tell
// No dependencies. Node 18+.
import { resolveNs } from 'node:dns/promises';

const BOOTSTRAP = process.env.STAR_LOOP_RDAP_BOOTSTRAP || 'https://data.iana.org/rdap/dns.json';
const names = process.argv.slice(2).map((d) => d.trim().toLowerCase().replace(/\.$/, ''));
if (!names.length) { console.error('Usage: node check-domain.mjs <domain> [...]'); process.exit(2); }

const get = (url) => fetch(url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/rdap+json, application/json' } });

async function check(domain, services) {
  if (!/^(?!-)[a-z0-9-]{1,63}(?<!-)\.[a-z0-9-]{2,63}$/.test(domain)) return ['unknown', 'write it as name.ending, for example example.com (other scripts in their xn-- form)'];
  const tld = domain.split('.')[1];
  const base = services.find(([tlds]) => tlds.includes(tld))?.[1].find((u) => u.startsWith('http'));
  if (!base) return ['unknown', `the .${tld} registry offers no RDAP; check at a registrar`];
  const res = await get(`${base.replace(/\/?$/, '/')}domain/${domain}`);
  if (res.status === 200) return ['taken', 'the registry has a record'];
  if (res.status !== 404) return ['unknown', `the registry answered ${res.status}`];
  const ns = await resolveNs(domain).catch(() => []);
  return ns.length ? ['taken', 'no registry record, but it has name servers'] : ['free', 'the registry has no record'];
}

let code = 0;
try {
  const res = await get(BOOTSTRAP);
  if (!res.ok) throw new Error(`answer ${res.status}`);
  const { services } = await res.json();
  for (const d of names) {
    const [state, why] = await check(d, services).catch((e) => ['unknown', e.cause?.message || e.message]);
    console.log(`${d}: ${state} (${why})`);
    code = state === 'unknown' ? 2 : state === 'taken' ? Math.max(code, 1) : code;
  }
} catch (e) {
  console.error(`Could not read the registry list: ${e.cause?.message || e.message}`);
  code = 2;
}
console.log(`Checked ${new Date().toISOString()}. "free" means not registered now. It can still be reserved, sold at a premium price or clash with a trademark.`);
process.exitCode = code;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fetch med omförsök vid 429, 5xx och nätverksfel (t.ex. timeout mot api.adversus.dk).
export async function request(url, opts = {}, tries = 5, wait = 1000) {
  for (let i = 0; ; i++) {
    let res;
    try {
      res = await fetch(url, opts);
    } catch (err) {
      if (i < tries - 1) {
        await sleep(wait * 2 ** i);
        continue;
      }
      throw new Error(`${opts.method ?? 'GET'} ${url} -> nätverksfel efter ${tries} försök: ${err.cause?.code ?? err.message}`);
    }
    if (res.ok) return res.status === 204 ? null : res.json();
    if ((res.status === 429 || res.status >= 500) && i < tries - 1) {
      await sleep(wait * 2 ** i);
      continue;
    }
    const body = await res.text();
    throw new Error(`${opts.method ?? 'GET'} ${url} -> ${res.status}: ${body.slice(0, 500)}`);
  }
}

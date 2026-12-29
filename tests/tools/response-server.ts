/**
 * A small web server on this computer that answers as an API does, for the end-to-end test.
 *
 * @packageDocumentation
 */
import { once } from "node:events";
import http from "node:http";
import type { AddressInfo } from "node:net";

/** A host name that every test browser finds on this computer. Its pages count as insecure, unlike those of `127.0.0.1`. */
export const INSECURE_HOST = "api.test";

/** JSON whose values a parser would change: a large number, a trailing zero, the order of keys and a repeated key. */
export const EXACT_JSON = '{"b":12345678901234567890,"10":1.50,"2":1e2,"a":[true,null],"a":"\\u00e4"}';

/** What the server sends for an address. */
interface Answer {
  /** The content type. */
  readonly type: string;
  /** The body. */
  readonly body: string;
  /** The status, 200 when missing. */
  readonly status?: number;
  /** More headers. */
  readonly headers?: Readonly<Record<string, string>>;
}

/** The headers GitHub sends for raw files, which forbid the page nearly everything. */
const STRICT_HEADERS = {
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  "x-content-type-options": "nosniff",
  "x-frame-options": "deny",
};

/** The answers, by path. */
const ANSWERS: Readonly<Record<string, Answer>> = {
  "/v1/exact": { type: "application/json; charset=utf-8", body: EXACT_JSON },
  "/v1/missing": { type: "application/json", status: 404, body: '{"error":{"code":"not_found"}}' },
  "/v1/broken": { type: "application/json", body: '{"a":1,"b":' },
  "/v1/problem": { type: "application/problem+json", body: '{"title":"Out of credit","status":403}' },
  "/v1/invoice": { type: "text/xml", body: "<invoice><total>1.50</total></invoice>" },
  "/v1/order": { type: "application/xml", body: '<?xml version="1.0"?><order><id>007</id></order>' },
  "/v1/styled": {
    type: "application/xml",
    body: '<?xml version="1.0"?><?xml-stylesheet type="text/css" href="data:text/css,a{color:red}"?><a>styled</a>',
  },
  "/v1/page": {
    type: "application/xml",
    body: '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Page</title></head><body>page</body></html>',
  },
  "/v1/broken-order": { type: "application/xml", body: "<order><id>007</order>" },
  "/v1/settings": { type: "text/yaml", body: "retries: 3\n" },
  "/raw/config.yaml": {
    type: "text/plain; charset=utf-8",
    body: "port: 0808\nhosts: [a, b]\n",
    headers: STRICT_HEADERS,
  },
  "/raw/notes.txt": { type: "text/plain", body: "a: 1\n" },
  "/form": {
    type: "text/html",
    body: '<!doctype html><title>Form</title><form method="post" action="/v1/exact"><button>Send</button></form>',
  },
  "/picture": { type: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' },
};

/** An answer that is larger than what the browser keeps for the page of tabs, about 10 MB. */
const HUGE: Answer = { type: "application/json", body: JSON.stringify({ data: "x".repeat(11_000_000) }) };

/** Answers requests like an API, and counts them. */
export class ResponseServer {
  readonly #requests: string[] = [];
  readonly #server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    this.#requests.push(pathname);
    const answer = this.#changingAnswer(pathname) ?? ANSWERS[pathname] ?? { type: "text/html", status: 404, body: "" };
    response.writeHead(answer.status ?? 200, { "content-type": answer.type, ...answer.headers });
    response.end(answer.body);
  });

  /**
   * Starts a server on a free port of this computer.
   *
   * @returns The server.
   */
  static async start(): Promise<ResponseServer> {
    const server = new ResponseServer();
    server.#server.listen(0, "127.0.0.1");
    await once(server.#server, "listening");
    return server;
  }

  /**
   * Returns the address of an answer.
   *
   * @param path - Its path, such as `/v1/exact`, with a query if one is wanted.
   * @param host - The name of the host, by default one whose pages count as secure.
   * @returns The address.
   */
  url(path: string, host = "127.0.0.1"): string {
    return `http://${host}:${String((this.#server.address() as AddressInfo).port)}${path}`;
  }

  /**
   * Counts the requests for a path since the server started.
   *
   * @param path - The path, without a query.
   * @returns How many there were.
   */
  count(path: string): number {
    return this.#requests.filter((request) => request === path).length;
  }

  /**
   * Returns the answers that are made for each request: one that differs every time, and one
   * that is too large to list with the others.
   *
   * @param path - The path that was asked for.
   * @returns The answer, or undefined for other paths.
   */
  #changingAnswer(path: string): Answer | undefined {
    if (path === "/v1/huge") return HUGE;
    if (path !== "/v1/stock") return undefined;
    return { type: "application/json", body: JSON.stringify({ item: "Pen", left: 10 - this.count(path) }) };
  }

  /** Stops the server and closes its connections. */
  close(): void {
    this.#server.close();
    this.#server.closeAllConnections();
  }
}

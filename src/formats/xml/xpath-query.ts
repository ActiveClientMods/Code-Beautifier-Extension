/** A token of an XPath expression, with what it turned out to be. */
interface Token {
  /** The token as written. */
  readonly text: string;
  /** Where it starts in the expression, after the spaces before it. */
  readonly start: number;
  /** Whether it is a name, a quoted string or number, or a symbol such as `/` or `[`. */
  readonly kind: "name" | "literal" | "symbol";
  /** What the token does, worked out from the token before it and after it. */
  role: "operator" | "nameTest" | "function" | "axis" | "other";
}

/** A name without a prefix: a letter or `_`, then letters, digits, `.`, `-` and `_`. */
const NC_NAME = String.raw`[\p{L}_][\p{L}\p{M}\p{N}_.\-·]*`;
/** The next token after spaces: a literal, a number, a name with an optional prefix, or a symbol. */
const TOKEN = new RegExp(
  String.raw`\s*(?:("[^"]*"|'[^']*'|\d+(?:\.\d*)?|\.\d+)|(${NC_NAME}(?::(?:${NC_NAME}|\*))?)|(//|::|\.\.|!=|<=|>=|[/|+\-=<>()[\]@,.*$]))`,
  "uy",
);
/** Tokens after which an operand follows, so `*` and names are not operators. */
const BEFORE_OPERAND = new Set(["@", "::", "(", "[", ","]);
/** Symbols that are operators. `*` is one too when it multiplies. */
const OPERATORS = new Set(["/", "//", "|", "+", "-", "=", "!=", "<", "<=", ">", ">="]);

/**
 * Splits an XPath expression into tokens and works out what each one does, following the
 * rules of XPath 1.0 for telling names, functions, axes and operators apart.
 *
 * @param expression - The expression.
 * @returns The tokens, or null if the expression has characters XPath does not know.
 */
function tokenize(expression: string): Token[] | null {
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  while (expression.slice(TOKEN.lastIndex).trim()) {
    const match = TOKEN.exec(expression);
    if (!match) return null;
    const [whole, literal, name, symbol] = match;
    const text = literal ?? name ?? symbol ?? "";
    const kind = literal !== undefined ? "literal" : name !== undefined ? "name" : "symbol";
    tokens.push({ text, start: match.index + whole.length - text.length, kind, role: "other" });
  }
  tokens.forEach((token, i) => {
    const previous = tokens[i - 1];
    const operandExpected = !previous || previous.role === "operator" || BEFORE_OPERAND.has(previous.text);
    if (token.kind === "name") {
      const next = tokens[i + 1]?.text;
      if (!operandExpected) token.role = "operator";
      else if (next === "(") token.role = "function";
      else if (next === "::") token.role = "axis";
      else token.role = "nameTest";
    } else if (token.text === "*") {
      token.role = operandExpected ? "nameTest" : "operator";
    } else if (OPERATORS.has(token.text)) {
      token.role = "operator";
    }
  });
  return tokens;
}

/**
 * Rewrites the names in an XPath expression so they match names as written in the file.
 *
 * @remarks
 * XPath 1.0 matches names by namespace, which needs each prefix bound beforehand, and a name
 * without a prefix never matches an element in a default namespace. So `/Invoice` finds nothing
 * in a UBL invoice. This turns each element name into a test of the name as written, the way
 * Copy XPath writes paths: `cac:InvoiceLine` becomes `*[name()='cac:InvoiceLine']` and
 * `cac:*` becomes `*[starts-with(name(),'cac:')]`. Attributes with a prefix are rewritten
 * the same way. Attributes without one are in no namespace and stay as they are.
 *
 * @param expression - The expression, such as `//cac:InvoiceLine[cbc:ID='2']`.
 * @returns The rewritten expression, or null if it cannot be split into tokens.
 */
export function namesAsWritten(expression: string): string | null {
  const tokens = tokenize(expression);
  if (!tokens) return null;
  let result = "";
  let copied = 0;
  tokens.forEach((token, i) => {
    if (token.role !== "nameTest" || token.text === "*") return;
    const previous = tokens[i - 1];
    const axis = previous?.text === "::" ? tokens[i - 2]?.text : previous?.text === "@" ? "attribute" : "child";
    const hasPrefix = token.text.includes(":");
    if (axis === "namespace" || (axis === "attribute" && !hasPrefix)) return;
    const test = token.text.endsWith(":*")
      ? `starts-with(name(),'${token.text.slice(0, -1)}')`
      : `name()='${token.text}'`;
    result += expression.slice(copied, token.start) + `*[${test}]`;
    copied = token.start + token.text.length;
  });
  return result + expression.slice(copied);
}

/**
 * Evaluates an XPath expression and returns the nodes it selects.
 *
 * @remarks
 * Names are read as written in the file, see {@link namesAsWritten}. An attribute stands for
 * its element. The browser's own XPath engine does the work, so all of XPath 1.0 is available:
 * `//`, axes, predicates on values and functions such as `contains()`.
 *
 * @param expression - The expression.
 * @param context - The node an absolute path starts from: the parent of the top-level nodes.
 * @returns The nodes in document order, or null if the expression is not valid XPath or does
 *   not select nodes.
 */
export function evaluateXPath(expression: string, context: Node): Node[] | null {
  const rewritten = namesAsWritten(expression);
  if (rewritten === null) return null;
  const document = context.ownerDocument ?? (context as Document);
  let result: XPathResult;
  try {
    result = document.evaluate(rewritten, context, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
  } catch {
    return null;
  }
  const nodes = new Set<Node>();
  for (let i = 0; i < result.snapshotLength; i++) {
    const node = result.snapshotItem(i);
    if (node) nodes.add(node instanceof Attr ? (node.ownerElement ?? node) : node);
  }
  return [...nodes];
}

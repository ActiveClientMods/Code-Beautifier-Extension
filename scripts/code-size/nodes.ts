/**
 * Reads what the size report needs from the syntax tree: which lines hold code or comments,
 * where nodes start and what they are called.
 *
 * @packageDocumentation
 */
import ts from "typescript";

/**
 * Parses a TypeScript file, with links from each node to its parent.
 *
 * @param path - The file's path.
 * @param text - Its text.
 * @returns The parsed file.
 */
export function parse(path: string, text: string): ts.SourceFile {
  const options = { languageVersion: ts.ScriptTarget.Latest, jsDocParsingMode: ts.JSDocParsingMode.ParseNone };
  return ts.createSourceFile(path, text, options, true);
}

/**
 * Lists the tokens of a file, the end of the file included, so comments after the last code
 * are read too.
 *
 * @param file - The parsed file.
 * @returns The tokens, in order.
 */
function tokensOf(file: ts.SourceFile): ts.Node[] {
  const tokens: ts.Node[] = [];
  const visit = (node: ts.Node): void => {
    const children = node.getChildren(file);
    if (children.length === 0) tokens.push(node);
    for (const child of children) visit(child);
  };
  visit(file);
  return tokens;
}

/**
 * Adds the lines from one position to another to a set.
 *
 * @param file - The file.
 * @param start - The first position.
 * @param end - The position after the last.
 * @param lines - The lines, counted from 0.
 */
function addLines(file: ts.SourceFile, start: number, end: number, lines: Set<number>): void {
  const last = file.getLineAndCharacterOfPosition(end).line;
  for (let line = file.getLineAndCharacterOfPosition(start).line; line <= last; line++) lines.add(line);
}

/**
 * Finds the lines of a file that have code on them, a string over several lines included.
 *
 * @param file - The parsed file.
 * @returns The lines, counted from 0.
 */
export function codeLinesOf(file: ts.SourceFile): Set<number> {
  const lines = new Set<number>();
  for (const token of tokensOf(file)) {
    if (token.kind !== ts.SyntaxKind.EndOfFileToken) addLines(file, token.getStart(file), token.getEnd(), lines);
  }
  return lines;
}

/**
 * Counts the lines of a file that hold only comments.
 *
 * @param file - The parsed file.
 * @param code - The lines with code on them.
 * @returns How many there are.
 */
export function countCommentLines(file: ts.SourceFile, code: ReadonlySet<number>): number {
  const lines = new Set<number>();
  // Comments are the trivia before tokens
  for (const token of tokensOf(file)) {
    for (const range of ts.getLeadingCommentRanges(file.text, token.pos) ?? []) {
      addLines(file, range.pos, range.end, lines);
    }
  }
  return [...lines].filter((line) => !code.has(line)).length;
}

/**
 * Lists the lines with code from the start of a node to its end, without its comment.
 *
 * @param node - The node.
 * @param file - Its file.
 * @param code - The lines of the file with code on them.
 * @returns The lines, counted from 0.
 */
export function codeLinesIn(node: ts.Node, file: ts.SourceFile, code: ReadonlySet<number>): Set<number> {
  const lines = new Set<number>();
  addLines(file, node.getStart(file), node.getEnd(), lines);
  return new Set([...lines].filter((line) => code.has(line)));
}

/**
 * Returns the line a node starts on.
 *
 * @param node - The node.
 * @param file - Its file.
 * @returns The line, counted from 1.
 */
export function lineOf(node: ts.Node, file: ts.SourceFile): number {
  return file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
}

/**
 * Returns the name of a declaration as written, such as `run` or `#run`.
 *
 * @param name - The name node, if there is one.
 * @returns The name, or null if it is computed or missing.
 */
export function nameOf(name: ts.Node | undefined): string | null {
  if (name === undefined) return null;
  if (ts.isIdentifier(name) || ts.isPrivateIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  return null;
}

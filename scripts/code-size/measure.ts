/**
 * Measures the files, classes and functions of the project for the size report.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import ts from "typescript";
import { type Cohesion, cohesionOf } from "./cohesion";
import { asListedFunction, type FunctionLike, functionName, innerFunctions, type Shape, shapeOf } from "./functions";
import { codeLinesIn, codeLinesOf, countCommentLines, lineOf, nameOf, parse } from "./nodes";

/** The size of a file. */
export interface FileSize {
  /** The path of the file, from the root of the project. */
  readonly file: string;
  /** All its lines. */
  readonly lines: number;
  /** The lines with code on them. */
  readonly code: number;
  /** The lines with only comments on them. */
  readonly comments: number;
}

/** Where a class or function is and how many lines of code it has. */
interface Measured {
  /** Its name, with its class or the function it is in for a function, such as `SearchBox.#run`. */
  readonly name: string;
  /** The path of its file, from the root of the project. */
  readonly file: string;
  /** The line it starts on, counted from 1. */
  readonly line: number;
  /** The lines with code on them. */
  readonly code: number;
}

/** The size of a class and how its methods hang together. */
export type ClassSize = Measured & Cohesion;

/** The size and shape of a function. */
export type FunctionSize = Measured & Shape & { readonly parameters: number };

/** Everything measured. */
export interface Sizes {
  /** Every file. */
  readonly files: FileSize[];
  /** Every class. */
  readonly classes: ClassSize[];
  /** Every function and method, also the ones inside other functions. */
  readonly functions: FunctionSize[];
}

/**
 * Counts the lines of code of a function that are its own, without those of the functions it
 * names inside, which are listed on their own.
 *
 * @param fn - The function.
 * @param file - Its file.
 * @param code - The lines of the file with code on them.
 * @returns How many there are.
 */
function ownCodeLines(fn: FunctionLike, file: ts.SourceFile, code: ReadonlySet<number>): number {
  const own = codeLinesIn(fn, file, code);
  for (const inner of innerFunctions(fn)) for (const line of codeLinesIn(inner, file, code)) own.delete(line);
  return own.size;
}

/**
 * Measures a file, its classes and its functions.
 *
 * @param path - The file's path.
 * @param sizes - Where the results go.
 */
export function measure(path: string, sizes: Sizes): void {
  const file = parse(path, fs.readFileSync(path, "utf8"));
  const code = codeLinesOf(file);
  sizes.files.push({
    file: path,
    lines: file.getLineStarts().length,
    code: code.size,
    comments: countCommentLines(file, code),
  });
  const visit = (node: ts.Node, outer: string): void => {
    let inner = outer;
    if (ts.isClassLike(node)) {
      const name = nameOf(node.name) ?? "(anonymous class)";
      const at = { name, file: path, line: lineOf(node, file), code: codeLinesIn(node, file, code).size };
      sizes.classes.push({ ...at, ...cohesionOf(node) });
      inner = `${name}.`;
    }
    const fn = asListedFunction(node);
    if (fn) {
      inner = functionName(fn, outer);
      const at = { name: inner, file: path, line: lineOf(fn, file), code: ownCodeLines(fn, file, code) };
      sizes.functions.push({ ...at, parameters: fn.parameters.length, ...shapeOf(fn) });
    }
    ts.forEachChild(node, (child) => {
      visit(child, inner);
    });
  };
  visit(file, "");
}

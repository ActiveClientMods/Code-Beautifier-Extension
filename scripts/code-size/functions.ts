/**
 * Finds the functions the size report lists and measures how branched they are.
 *
 * @packageDocumentation
 */
import ts from "typescript";
import { nameOf } from "./nodes";

/** A function, method, constructor or accessor, or a function that a variable or field names. */
export type FunctionLike =
  | ts.FunctionDeclaration
  | ts.MethodDeclaration
  | ts.ConstructorDeclaration
  | ts.AccessorDeclaration
  | ts.ArrowFunction
  | ts.FunctionExpression;

/** How branched a function is. */
export interface Shape {
  /** 1 plus the number of branches. */
  readonly complexity: number;
  /** How deeply its branches and loops nest. */
  readonly nesting: number;
}

/** The syntax that branches, and so adds 1 to a function's complexity. */
const BRANCHES = new Set([
  ts.SyntaxKind.IfStatement,
  ts.SyntaxKind.ConditionalExpression,
  ts.SyntaxKind.CaseClause,
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.CatchClause,
]);

/** The operators that branch. */
const BRANCHING_OPERATORS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

/** The statements that nest one level deeper. */
const NESTING = new Set([
  ts.SyntaxKind.IfStatement,
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.SwitchStatement,
  ts.SyntaxKind.TryStatement,
]);

/**
 * Tells whether a node declares a function with its own name: a function, a method, a
 * constructor or an accessor.
 *
 * @param node - The node.
 * @returns Whether it does.
 */
function isDeclaredFunction(
  node: ts.Node,
): node is ts.FunctionDeclaration | ts.MethodDeclaration | ts.ConstructorDeclaration | ts.AccessorDeclaration {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isAccessor(node)
  );
}

/**
 * Tells whether a function expression is what a variable, field or property holds, which
 * gives it that name.
 *
 * @param node - The function expression.
 * @returns Whether it is.
 */
function isNamedByParent(node: ts.ArrowFunction | ts.FunctionExpression): boolean {
  const { parent } = node;
  const holds = ts.isVariableDeclaration(parent) || ts.isPropertyDeclaration(parent) || ts.isPropertyAssignment(parent);
  return holds && parent.initializer === node;
}

/**
 * Tells whether a function is listed on its own: a declaration, a method or one that a
 * variable or field names. A callback without a name is part of the function it is in.
 *
 * @param node - The node.
 * @returns The function, or null if the node is not one listed on its own.
 */
export function asListedFunction(node: ts.Node): FunctionLike | null {
  if (isDeclaredFunction(node)) return node.body ? node : null;
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return isNamedByParent(node) ? node : null;
  return null;
}

/**
 * Returns the name a function is listed by.
 *
 * @param node - The function.
 * @param outer - The class it is in, ending in a dot, or the function it is in.
 * @returns The name, such as `SearchBox.#run` or `build > visit`.
 */
export function functionName(node: FunctionLike, outer: string): string {
  let own: string | null;
  if (ts.isConstructorDeclaration(node)) own = "constructor";
  else if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) own = nameOf(declarationOf(node).name);
  else own = nameOf(node.name);
  const name = own ?? "(anonymous)";
  if (outer === "") return name;
  return outer.endsWith(".") ? `${outer}${name}` : `${outer} > ${name}`;
}

/**
 * Returns the variable or property that names a function.
 *
 * @param node - The function.
 * @returns What names it.
 */
function declarationOf(
  node: ts.ArrowFunction | ts.FunctionExpression,
): ts.VariableDeclaration | ts.PropertyDeclaration | ts.PropertyAssignment {
  return node.parent as ts.VariableDeclaration | ts.PropertyDeclaration | ts.PropertyAssignment;
}

/**
 * Lists the functions listed on their own inside a function, at any depth.
 *
 * @param node - The function.
 * @returns The functions in it.
 */
export function innerFunctions(node: FunctionLike): FunctionLike[] {
  const found: FunctionLike[] = [];
  const visit = (child: ts.Node): void => {
    const inner = asListedFunction(child);
    if (inner) found.push(inner);
    ts.forEachChild(child, visit);
  };
  ts.forEachChild(node, visit);
  return found;
}

/**
 * Measures the complexity and the nesting of a function's own code, without the functions it
 * names inside.
 *
 * @param node - The function.
 * @returns How branched it is.
 */
export function shapeOf(node: FunctionLike): Shape {
  let complexity = 1;
  let nesting = 0;
  const visit = (child: ts.Node, depth: number): void => {
    if (child !== node && asListedFunction(child)) return;
    if (BRANCHES.has(child.kind)) complexity++;
    if (ts.isBinaryExpression(child) && BRANCHING_OPERATORS.has(child.operatorToken.kind)) complexity++;
    // An else if goes on at the depth of its if
    const isElseIf = ts.isIfStatement(child) && ts.isIfStatement(child.parent) && child.parent.elseStatement === child;
    const nested = NESTING.has(child.kind) && !isElseIf ? depth + 1 : depth;
    nesting = Math.max(nesting, nested);
    ts.forEachChild(child, (grandchild) => {
      visit(grandchild, nested);
    });
  };
  visit(node, 0);
  return { complexity, nesting };
}

/**
 * Tells how the methods of a class hang together, to see whether it does one thing or holds
 * parts that could stand on their own.
 *
 * @remarks
 * Two methods are in the same group when one calls the other or both use the same field. This
 * is the measure known as LCOM4. The constructor is left out, as it sets up every field, and so
 * are static members. A method that uses no field, and calls no method that does, joins no
 * group and links none: it could be a function of its own, so the methods that call it do not
 * depend on each other through it.
 *
 * @packageDocumentation
 */
import ts from "typescript";
import { nameOf } from "./nodes";

/** How the methods of a class hang together. */
export interface Cohesion {
  /** The methods, in groups that share no field and call no method of another group. */
  readonly groups: readonly (readonly string[])[];
  /** The methods that use no field and call no method that does. */
  readonly stateless: readonly string[];
  /** How many methods, getters and setters the class has. */
  readonly methods: number;
  /** How many fields the class has, including parameter properties. */
  readonly fields: number;
}

/** Sets of names that are joined one pair at a time, to find which names belong together. */
class UnionFind {
  readonly #leader = new Map<string, string>();

  /**
   * Returns the name that stands for the set a name is in.
   *
   * @param name - The name.
   * @returns The name of its set.
   */
  find(name: string): string {
    const found = this.#leader.get(name) ?? name;
    if (found === name) return name;
    const root = this.find(found);
    this.#leader.set(name, root);
    return root;
  }

  /**
   * Puts two names, and everything in their sets, in one set.
   *
   * @param a - One name.
   * @param b - The other name.
   */
  join(a: string, b: string): void {
    this.#leader.set(this.find(a), this.find(b));
  }
}

/**
 * Tells whether a class member is a method: a method, an accessor or a field that holds a function.
 *
 * @param member - The member.
 * @returns Whether it is.
 */
function isMethod(member: ts.ClassElement): boolean {
  if (ts.isMethodDeclaration(member) || ts.isAccessor(member)) return true;
  const initializer = ts.isPropertyDeclaration(member) ? member.initializer : undefined;
  return initializer !== undefined && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer));
}

/**
 * Tells whether a node is declared `static`.
 *
 * @param node - The node.
 * @returns Whether it is.
 */
function isStatic(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false;
  return ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword) ?? false;
}

/**
 * Lists the instance members of a class and their names: its fields and methods, and the
 * parameters of its constructor that declare fields.
 *
 * @param node - The class.
 * @returns The members, without the constructor and static ones, and the names of all.
 */
function instanceMembers(node: ts.ClassLikeDeclaration): { members: ts.ClassElement[]; names: Set<string> } {
  const members = node.members.filter((member) => !ts.isConstructorDeclaration(member) && !isStatic(member));
  const names = new Set(members.map((member) => nameOf(member.name)).filter((name) => name !== null));
  const constructor = node.members.find(ts.isConstructorDeclaration);
  if (constructor === undefined) return { members, names };
  for (const parameter of constructor.parameters) {
    const name = nameOf(parameter.name);
    if (name !== null && ts.isParameterPropertyDeclaration(parameter, constructor)) names.add(name);
  }
  return { members, names };
}

/**
 * Lists the members of the instance that each member of a class uses through `this`.
 *
 * @param members - The members.
 * @param names - The names of the instance's members.
 * @returns The names each member uses, by its name.
 */
function memberUses(members: readonly ts.ClassElement[], names: ReadonlySet<string>): Map<string, Set<string>> {
  const uses = new Map<string, Set<string>>();
  for (const member of members) {
    const own = nameOf(member.name);
    if (own === null) continue;
    const used = uses.get(own) ?? new Set<string>();
    const visit = (child: ts.Node): void => {
      const isMemberUse =
        ts.isPropertyAccessExpression(child) &&
        child.expression.kind === ts.SyntaxKind.ThisKeyword &&
        names.has(child.name.text);
      if (isMemberUse) used.add(child.name.text);
      ts.forEachChild(child, visit);
    };
    ts.forEachChild(member, visit);
    uses.set(own, used);
  }
  return uses;
}

/**
 * Finds the methods that use a field, or call a method that does.
 *
 * @param methods - The names of the methods.
 * @param fields - The names of the fields.
 * @param uses - The members each member uses.
 * @returns The names of those methods.
 */
function statefulMethods(
  methods: readonly string[],
  fields: ReadonlySet<string>,
  uses: ReadonlyMap<string, ReadonlySet<string>>,
): Set<string> {
  const stateful = new Set<string>();
  const usesState = (name: string): boolean =>
    [...(uses.get(name) ?? [])].some((used) => fields.has(used) || stateful.has(used));
  for (let grew = true; grew;) {
    const before = stateful.size;
    for (const method of methods) if (usesState(method)) stateful.add(method);
    grew = stateful.size > before;
  }
  return stateful;
}

/**
 * Splits the methods of a class into groups that share no field and call no method of
 * another group.
 *
 * @param node - The class.
 * @returns The groups, with their methods in the order they are declared, and the rest.
 */
export function cohesionOf(node: ts.ClassLikeDeclaration): Cohesion {
  const { members, names } = instanceMembers(node);
  const methods = [...new Set(members.filter(isMethod).map((member) => nameOf(member.name) ?? "?"))];
  const fields = new Set([...names].filter((name) => !methods.includes(name)));
  const uses = memberUses(members, names);
  const stateful = statefulMethods(methods, fields, uses);
  const sets = new UnionFind();
  for (const [name, used] of uses) {
    for (const each of used) if (fields.has(each) || stateful.has(each)) sets.join(name, each);
  }
  const groups = new Map<string, string[]>();
  for (const method of methods.filter((each) => stateful.has(each))) {
    const root = sets.find(method);
    groups.set(root, [...(groups.get(root) ?? []), method]);
  }
  return {
    groups: [...groups.values()],
    stateless: methods.filter((each) => !stateful.has(each)),
    methods: methods.length,
    fields: fields.size,
  };
}

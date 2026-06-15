// https://www.typescriptlang.org/docs/handbook/mixins.html

// The generic type of a class; `InstType` is the type of the class instance.
type Class<InstType> = new (...args: any[]) => InstType;

// ============================================================================
// Shared override guard (type-neutral — only inspects prototypes, never composes)
// ============================================================================

// Collect every method name on a class's prototype chain (own + inherited),
// excluding `constructor` and Object.prototype.
function prototypeMemberNames(cls: Class<any>): Set<string> {
    const names = new Set<string>();
    let proto = cls.prototype;
    while (proto && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
            if (key !== "constructor") names.add(key);
        }
        proto = Object.getPrototypeOf(proto);
    }
    return names;
}

// Throws if any mixin in `composed` redefines a member already present on `base`
// or on an earlier mixin. `base` is treated as opaque, so overrides it acquired
// through ordinary subclassing are allowed; only the mixin levels added on top of
// it are checked. This performs no composition — it inspects the already-built
// class and returns void or throws, so it is type-neutral.
//
// Note: only prototype methods are checked. Instance fields set in a constructor
// (e.g. `vertices`, `edges`) are not on the prototype, so field/field clashes are
// not detected without instantiating, which we avoid (constructors may have effects).
function assertNoOverriddenMembers(composed: Class<any>, base: Class<any>): void {
    const seen = prototypeMemberNames(base);
    let proto = composed.prototype;
    while (proto && proto !== base.prototype && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
            if (key === "constructor") continue;
            if (seen.has(key)) {
                throw new Error(
                    `Class composition: mixin redefines member "${key}" already present earlier in the chain. ` +
                        `Overriding is not composition — use explicit subclassing instead.`,
                );
            }
            seen.add(key);
        }
        proto = Object.getPrototypeOf(proto);
    }
}

// ============================================================================
// mixinClasses — additive, order-independent, unbounded arity.
//
// Every transformer is checked against the BASE, so transformers must be
// independent (each requires only the base; none depends on another's members).
// This is the "mixin" pattern: a commutative merge of capabilities. The result
// type is a flat intersection of every transformer's additions.
// ============================================================================

type ClassTransformer<BaseClass extends Class<any>> = BaseClass extends Class<infer I> ? (cls: BaseClass) => Class<I> : never;

// Instance members contributed by a single transformer (computed at its own constraint).
type CTInst<CT extends ClassTransformer<any>> = InstanceType<ReturnType<CT>>;

// The function-typed member names of a type.
type MethodNames<T> = { [K in keyof T]-?: T[K] extends Function ? K : never }[keyof T];

// A presence-only dependency requirement derived from a transformer: every method
// it adds, mapped to `Function`. Use this to declare what a dependent transformer
// needs from earlier ones, e.g.
//   <T extends Class<GraphBase & RequiredMethods<typeof ClassModuleA>>>(Prev: T) => ...
// Mapping to `Function` (rather than each method's real signature) is deliberate:
// the constraint leaks into the composed type via the generic base's apparent type,
// and a concrete signature would override the real method (losing params / `this` /
// chaining). `Function` carries no call signature, so the real method governs.
type RequiredMethods<CT extends ClassTransformer<any>> = { [K in MethodNames<CTInst<CT>>]: Function };

type ComposedClass<B extends Class<any>, Mixins extends ClassTransformer<any>[]> =
    Mixins extends [infer Head extends ClassTransformer<any>, ...infer Tail extends ClassTransformer<any>[]] ?
        B extends Class<infer I> ?
            ComposedClass<Class<I & CTInst<Head>>, Tail> // fold one mixin in, recurse on the rest
        :   never
    :   B; // no mixins left → base class unchanged

function mixinClasses<B extends Class<any>, Mixins extends ClassTransformer<B>[]>(base: B, ...mixins: Mixins): ComposedClass<B, Mixins> {
    const composed = (mixins as Array<(c: Class<any>) => Class<any>>).reduce((cls, mixin) => mixin(cls), base as Class<any>);
    assertNoOverriddenMembers(composed, base);
    // Irreducible cast: a runtime reduce can't be matched to the computed result type.
    return composed as ComposedClass<B, Mixins>;
}

// ============================================================================
// composeClasses — ordered, dependency-aware, capped arity.
//
// Each step's OUTPUT instance type feeds the next step's INPUT — the `pipe`
// pattern. That makes contravariance work *for* us: a mixin that demands a
// richer input (e.g. one that needs `methodA`) only type-checks if an earlier
// step actually added it, so wrong orderings are rejected at compile time.
// Cost: a fixed maximum arity (one overload per count; extend as needed).
// ============================================================================

// A mixin maps a class of `In`-instances to a class of `Out`-instances.
type Mixin<In extends object, Out extends object> = (cls: Class<In>) => Class<Out>;

function composeClasses<A extends object>(base: Class<A>): Class<A>;
function composeClasses<A extends object, B extends object>(base: Class<A>, m1: Mixin<A, B>): Class<B>;
function composeClasses<A extends object, B extends object, C extends object>(
    base: Class<A>,
    m1: Mixin<A, B>,
    m2: Mixin<B, C>, // input is B — the output of m1
): Class<C>;
function composeClasses<A extends object, B extends object, C extends object, D extends object>(
    base: Class<A>,
    m1: Mixin<A, B>,
    m2: Mixin<B, C>,
    m3: Mixin<C, D>,
): Class<D>;
function composeClasses<A extends object, B extends object, C extends object, D extends object, E extends object>(
    base: Class<A>,
    m1: Mixin<A, B>,
    m2: Mixin<B, C>,
    m3: Mixin<C, D>,
    m4: Mixin<D, E>,
): Class<E>;
function composeClasses(base: Class<any>, ...mixins: Array<(c: Class<any>) => Class<any>>): Class<any> {
    const composed = mixins.reduce((cls, mixin) => mixin(cls), base);
    assertNoOverriddenMembers(composed, base);
    return composed;
}

// ============================================================================
// Example
// ============================================================================

type EdgeList = [string, string][];
type VertexSet = Set<string>;

type GraphData = {
    vertices: VertexSet;
    edges: EdgeList;
};

class GraphBase implements GraphData {
    vertices: VertexSet = new Set();
    edges: EdgeList = [];
}

// Independent transformers — each requires only the base.
const ClassModuleCore = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        addEdge(src: string, trg: string) {
            this.edges.push([src, trg]);
            this.vertices.add(src);
            this.vertices.add(trg);
            return this;
        }
        addVertex(id: string) {
            this.vertices.add(id);
            return this;
        }
    };

const ClassModuleA = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        methodA() {
            return this;
        }
    };

const ClassModuleB = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        methodB() {
            return this;
        }
    };

// Dependent transformer — requires every method of ClassModuleA to already exist.
// Used to exercise composeClasses' ordering check (it must be composed AFTER
// ClassModuleA). `RequiredMethods` derives the presence-only constraint from the
// source transformer (see its definition for why presence, not signatures).
const ClassModuleBNeedsA = <T extends Class<GraphBase & RequiredMethods<typeof ClassModuleA>>>(PrevClass: T) =>
    class extends PrevClass {
        methodB() {
            this.methodA(); // only valid because the constraint guarantees methodA exists
            return this;
        }
    };

// ── mixinClasses: additive, order-independent (all transformers independent) ──
const GraphMixed = mixinClasses(GraphBase, ClassModuleCore, ClassModuleA, ClassModuleB);
new GraphMixed().addEdge("v1", "v2").methodA().methodB();

// ── composeClasses: ordered, dependency-aware ──
// Correct order: methodA (from ClassModuleA) is present before ClassModuleBNeedsA runs.
const GraphComposed = composeClasses(GraphBase, ClassModuleCore, ClassModuleA, ClassModuleBNeedsA);
new GraphComposed().addEdge("v1", "v2").methodA().methodB();

// Wrong order: ClassModuleBNeedsA before ClassModuleA → methodA missing at that point.
// The @ts-expect-error asserts the mistake IS caught at compile time; if a future
// change stops it from erroring, this line will itself error (unused directive).
// @ts-expect-error ClassModuleBNeedsA requires methodA, which ClassModuleA has not added yet
composeClasses(GraphBase, ClassModuleCore, ClassModuleBNeedsA, ClassModuleA);

import { Class, ClassTransformer, CTInst, MethodNames } from "../utilityTypes/classes";
import { assertNoOverriddenMembers } from "./noCollisions";

// ============================================================================
// composeClasses — ordered, dependency-aware, capped arity.
//
// Each step's OUTPUT instance type feeds the next step's INPUT — the `pipe`
// pattern. That makes contravariance work *for* us: a mixin that demands a
// richer input (e.g. one that needs `methodA`) only type-checks if an earlier
// step actually added it, so wrong orderings are rejected at compile time.
// Cost: a fixed maximum arity (one overload per count; extend as needed).
//
// To declare a mixin's dependency on an earlier one, constrain it with
// `RequiredMethods<typeof OtherModule>` (see utilityTypes/classes).
//
// For order-independent merging of independent mixins, use `mixinClasses` instead.
// ============================================================================

// A mixin maps a class of `In`-instances to a class of `Out`-instances.
export type Mixin<In extends object, Out extends object> = (cls: Class<In>) => Class<Out>;

export function composeClasses<A extends object>(base: Class<A>): Class<A>;
export function composeClasses<A extends object, B extends object>(base: Class<A>, m1: Mixin<A, B>): Class<B>;
export function composeClasses<A extends object, B extends object, C extends object>(
    base: Class<A>,
    m1: Mixin<A, B>,
    m2: Mixin<B, C>, // input is B — the output of m1
): Class<C>;
export function composeClasses<A extends object, B extends object, C extends object, D extends object>(base: Class<A>, m1: Mixin<A, B>, m2: Mixin<B, C>, m3: Mixin<C, D>): Class<D>;
export function composeClasses<A extends object, B extends object, C extends object, D extends object, E extends object>(base: Class<A>, m1: Mixin<A, B>, m2: Mixin<B, C>, m3: Mixin<C, D>, m4: Mixin<D, E>): Class<E>;
export function composeClasses(base: Class<any>, ...mixins: Array<(c: Class<any>) => Class<any>>): Class<any> {
    const composed = mixins.reduce((cls, mixin) => mixin(cls), base);
    assertNoOverriddenMembers(composed, base);
    return composed;
}

// A presence-only dependency requirement derived from a transformer: every method
// it adds, mapped to `Function`. Use this to declare what a dependent transformer
// needs from earlier ones, e.g.
//   <T extends Class<Base & RequiredMethods<typeof OtherModule>>>(Prev: T) => ...
//
// Mapping to `Function` (rather than each method's real signature) is deliberate:
// a generic base class (`extends PrevClass` where `PrevClass: T`) exposes its
// inherited members via T's constraint, so whatever signature we put here leaks
// into the composed type and intersects with the real method. `Function` carries no
// concrete call signature, so the real method governs at call sites — params and the
// polymorphic `this` return stay precise. Any concrete signature would override the
// real method (`() => unknown` poisons, `=> any` loses `this`, a precise signature
// narrows, and `<This>(this: This) => This` is rejected outright).
export type RequiredMethods<CT extends ClassTransformer<any>> = { [K in MethodNames<CTInst<CT>>]: Function };

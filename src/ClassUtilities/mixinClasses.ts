import { Class, ClassTransformer, CTInst } from "../utilityTypes/classes";
import { assertNoOverriddenMembers } from "./noCollisions";

// ============================================================================
// mixinClasses — additive, order-independent, unbounded arity.
//
// Every transformer is checked against the BASE, so transformers must be
// independent (each requires only the base; none depends on another's members).
// This is the "mixin" pattern: a commutative merge of capabilities. The result
// type is a flat intersection of every transformer's additions.
//
// For ordered, dependency-aware composition (where one mixin may rely on another's
// members), use `composeClasses` instead.
// ============================================================================

// Fold each transformer's added instance members into one intersection.
export type ComposedClass<B extends Class<any>, Mixins extends ClassTransformer<any>[]> =
    Mixins extends [infer Head extends ClassTransformer<any>, ...infer Tail extends ClassTransformer<any>[]] ?
        B extends Class<infer I> ?
            ComposedClass<Class<I & CTInst<Head>>, Tail> // fold one mixin in, recurse on the rest
        :   never
    :   B; // no mixins left → base class unchanged

export function mixinClasses<B extends Class<any>, Mixins extends ClassTransformer<B>[]>(base: B, ...mixins: Mixins): ComposedClass<B, Mixins> {
    const composed = (mixins as Array<(c: Class<any>) => Class<any>>).reduce((cls, mixin) => mixin(cls), base as Class<any>);
    assertNoOverriddenMembers(composed, base);
    // Irreducible cast: a runtime reduce can't be matched to the computed result type.
    return composed as ComposedClass<B, Mixins>;
}

import { Class } from "../utilityTypes/classes";

// Collect every method name on a class's prototype chain (own + inherited),
// excluding `constructor` and Object.prototype.
export function prototypeMemberNames(cls: Class<any>): Set<string> {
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
export function assertNoOverriddenMembers(composed: Class<any>, base: Class<any>): void {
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

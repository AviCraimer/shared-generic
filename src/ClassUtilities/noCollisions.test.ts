import { assertNoOverriddenMembers, prototypeMemberNames } from "./noCollisions";

class Base {
    foo() {
        return this;
    }
}

describe("prototypeMemberNames", () => {
    test("collects own + inherited method names, excluding constructor", () => {
        class A extends Base {
            bar() {}
        }
        expect(prototypeMemberNames(A)).toEqual(new Set(["bar", "foo"]));
    });

    test("ignores instance fields set in the constructor (not on prototype)", () => {
        class WithField {
            x = 1;
            method() {}
        }
        expect(prototypeMemberNames(WithField)).toEqual(new Set(["method"]));
    });
});

describe("assertNoOverriddenMembers", () => {
    test("passes when no member is redefined across the added levels", () => {
        class A extends Base {
            bar() {}
        }
        class B extends A {
            baz() {}
        }
        expect(() => assertNoOverriddenMembers(B, Base)).not.toThrow();
    });

    test("throws when a later level redefines an earlier member", () => {
        class A extends Base {
            bar() {}
        }
        class B extends A {
            bar() {} // redefines bar from A
        }
        expect(() => assertNoOverriddenMembers(B, A)).toThrow(/redefines member "bar"/);
    });

    test("throws when an added level redefines a base member", () => {
        class A extends Base {
            foo() {
                return this;
            } // redefines Base.foo
        }
        expect(() => assertNoOverriddenMembers(A, Base)).toThrow(/redefines member "foo"/);
    });

    test("treats the base as opaque — overrides inside the base are allowed", () => {
        class BaseSub extends Base {
            foo() {
                return this;
            } // ordinary subclass override, below the boundary
        }
        class A extends BaseSub {
            bar() {}
        }
        expect(() => assertNoOverriddenMembers(A, BaseSub)).not.toThrow();
    });
});

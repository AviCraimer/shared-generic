// Work in progress, need to review and write tests

import { SubstitutionMap, createLazySubstitutionProxy } from "./SubstitutionMap.ignore";

const obj = {
    x: { type: VarSym, name: "x" },
    y: { type: VarSym, name: "y" },
    z: 42,
    str: "Hello",
    bool: true,
    nested: {
        a: { type: VarSym, name: "a" },
        b: [{ type: VarSym, name: "b" }, 2, 3, "world"],
    },
};

const initialSubMap = new SubstitutionMap(
    new Map([
        ["x", 10],
        ["a", "foo"],
        ["b", 100],
    ])
);

const proxiedObj = createLazySubstitutionProxy(obj, initialSubMap);

console.log(proxiedObj.x); // Output: 10
console.log(proxiedObj.y); // Output: { type: Symbol(This is a variable), name: 'y' }
console.log(proxiedObj.z); // Output: 42
console.log(proxiedObj.str); // Output: "Hello"
console.log(proxiedObj.bool); // Output: true
console.log(proxiedObj.nested.a); // Output: 'foo'
console.log(proxiedObj.nested.b); // Output: [100, 2, 3, "world"]

// Update substitutions
proxiedObj.updateSubstitutions(new SubstitutionMap(new Map([["y", 20]])));

console.log(proxiedObj.y); // Output: 20

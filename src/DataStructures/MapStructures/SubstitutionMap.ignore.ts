import { isEqual } from "lodash";

const VarSym = Symbol("This is a variable");
type VarSym = typeof VarSym;

export type VariableBase = {
    type: VarSym;
    name: string;
};

type BaseValue = string | number | boolean | symbol | null | undefined;

type Substitutable = BaseValue | VariableBase | { [key: string]: Substitutable } | Substitutable[];

type StringMap<V> = Map<string, V>;
type SubMapImmutability = "strict" | "defsOnly" | "mutable";

export class SubstitutionMap {
    // Defines substitutions mapping from the variable name to a value of type T.
    private definitions: StringMap<Substitutable>;

    // `strict` immutability means no setting variables after creation
    // `defsOnly` means you cannot change the definition of a variable once it has been defined.
    // `mutable` means anything goes.
    readonly immutable: SubMapImmutability;

    constructor(initial: StringMap<Substitutable> = new Map(), immutable: SubMapImmutability = "defsOnly") {
        this.immutable = immutable;
        this.definitions = new Map(initial);
    }
    static isVariable(expr: any): expr is VariableBase {
        return expr && typeof expr === "object" && "type" in expr && expr.type === VarSym;
    }

    // Returns false if set operation failed.
    set(varName: string, expr: Substitutable): this | false {
        let goodToSet: boolean = false;
        switch (this.immutable) {
            case "mutable":
                goodToSet = true;
                break;
            case "defsOnly":
                goodToSet = this.definitions.get(varName) === undefined;
                break;
            case "strict":
                break;
        }

        if (goodToSet) {
            this.definitions.set(varName, expr);
            return this;
        } else {
            return false;
        }
    }

    // Applies the substitution to any value. If the value is a Variable object, it checks the substitution definitions and returns substitute. If expr is not a variable or not in the map it acts as identity.
    // Be aware, this compromises strict type safety for ease of use. It is up to the developer to ensure that the type of the value does not change with substitution.
    apply<T extends Substitutable>(value: T): T {
        if (SubstitutionMap.isVariable(value)) {
            // ATTN: Type casting here
            return (this.definitions.get(value.name) as T) ?? value;
        } else {
            return value;
        }
    }

    applyRec<T extends Substitutable>(value: T): T {
        if (Array.isArray(value)) {
            return value.map((x) => this.applyRec(x)) as T;
        } else if (value && typeof value === "object" && !SubstitutionMap.isVariable(value)) {
            const copy: T & object & { [x: string]: any } = { ...value };
            Object.entries(value).forEach(([key, value]) => {
                copy[key] = this.applyRec(value);
            });
            return copy as T;
        } else {
            return this.apply(value);
        }
    }

    // Returns a new SubstituionMap with the definitions at given variable names (if any). This is useful if you want to substitute for one or more selected variables.
    pick(...varNames: string[]) {
        const newMap = new SubstitutionMap(new Map(), this.immutable);

        // We set on the definitions directly to bypass immutability
        const newDefinitions = newMap.definitions;
        varNames.forEach((name) => {
            const value = this.definitions.get(name);
            if (value) {
                newDefinitions.set(name, value);
            }
        });

        return newMap;
    }

    // Compose two disjoint substitution maps. Will throw an error if there are overlapping definitions.
    compose(subMapB: SubstitutionMap): SubstitutionMap {
        const newMap = new SubstitutionMap();

        this.definitions.forEach((valA, key) => {
            const valB = subMapB.definitions.get(key);
            if (!isEqual(valB, valA)) {
                throw new Error(`Overlapping definitions in SubstitutionMap composition for variable ${key}.`);
            } else {
                newMap.set(key, valA);
            }
        });
        // Having checked that none of the keys in A are defined in B, we can simply add B values.
        subMapB.definitions.forEach((valB, key) => {
            newMap.set(key, valB);
        });
        return newMap;
    }

    // Merges-in subMapB with `this`.  For overlapping definitions, the definitions of subMapB overwrite those of `this`.
    merge(subMapB: SubstitutionMap): SubstitutionMap {
        const newMap = new SubstitutionMap();
        this.definitions.forEach((val, key) => {
            newMap.definitions.set(key, val);
        });
        subMapB.definitions.forEach((val, key) => {
            newMap.definitions.set(key, val);
        });
        return newMap;
    }

    get size() {
        return this.definitions.size;
    }
}

export function createLazySubstitutionProxy<T extends Substitutable & object>(target: T, initialSubMap: SubstitutionMap = new SubstitutionMap()): T & { updateSubs: (newSubMap: SubstitutionMap) => void } {
    let subMap = initialSubMap;

    const proxyHandler: ProxyHandler<T> = {
        get(target, prop) {
            if (prop === "updateSubs") {
                return (newSubMap: SubstitutionMap) => {
                    if (subMap.immutable === "defsOnly") {
                        subMap = subMap.compose(newSubMap);
                    } else if (subMap.immutable === "mutable") {
                        subMap = subMap.merge(newSubMap);
                    } else {
                        throw new Error(`Cannot update substitutions due to 'strict' immutability`);
                    }
                    return target;
                };
            }

            const value = Reflect.get(target, prop);
            if (SubstitutionMap.isVariable(value)) {
                return subMap.apply(value);
            } else if (value && typeof value === "object" && value) {
                return createLazySubstitutionProxy(value, subMap);
            } else {
                return value;
            }
        },
        set(target, prop, value) {
            return Reflect.set(target, prop, value);
        },
    };

    return new Proxy(target, proxyHandler) as T & { updateSubs: (newSubMap: SubstitutionMap) => void };
}

// I Probably won't use this. Copying proxy objects is an issue.
// export function createLazySubstitutionProxy<T extends Substitutable & object>(target: T, initialSubMap: SubstitutionMap = new SubstitutionMap()): T & { updateSubs: (newSubMap: SubstitutionMap) => void } {
//     let subMap = initialSubMap;

//     const proxy = new Proxy(target, {
//         get(target, prop) {
//             if (prop === "updateSubs") {
//                 return (newSubMap: SubstitutionMap) => {
//                     if (subMap.immutable === "defsOnly") {
//                         subMap = subMap.compose(newSubMap);
//                     } else if (subMap.immutable === "mutable") {
//                         subMap = subMap.merge(newSubMap);
//                     } else {
//                         // 'strict'
//                         throw new Error(`Cannot update substitutions due to 'strict' immutability`);
//                     }
//                     return target;
//                 };
//             }

//             const value = Reflect.get(target, prop);
//             if (SubstitutionMap.isVariable(value)) {
//                 // If we are getting a property inside a variable we don't need to do replacement (variables should not contain other variables).
//                 return value;
//             } else {
//                 return subMap.applyRec(value as T);
//             }
//         },
//         set(target, prop, value) {
//             return Reflect.set(target, prop, value);
//         },
//     });

//     return proxy as T & { updateSubs: (newSubMap: SubstitutionMap) => void };
// }

// Alternative code written by AI. Refactoring
// export function lazySub<T extends Substitutable>(target: T, initialSubMap: SubstitutionMap = new SubstitutionMap()) {
//     let subMap = initialSubMap;

//     // Work in progress
//     type lazySub<S> = {
//         __value__: S;
//         get<K extends keyof S>(): S | LazySub<S>;
//     };
//     return {
//         __value__: target,
//         get<K extends keyof T>(key?: K): T[K] {
//             let value = target;

//             if (key) {
//                 value = target[key];
//             }
//             return lazySub(subMap.apply(value), subMap);
//         },
//         // set<K extends keyof T>(key: K, value: T[K]): void {
//         //     target[key] = value;
//         // },
//         updateSubs(newSubMap: SubstitutionMap): void {
//             if (subMap.immutable === "defsOnly") {
//                 subMap = subMap.compose(newSubMap);
//             } else if (subMap.immutable === "mutable") {
//                 subMap = subMap.merge(newSubMap);
//             } else {
//                 throw new Error(`Cannot update substitutions due to 'strict' immutability`);
//             }
//         },
//     };
// }

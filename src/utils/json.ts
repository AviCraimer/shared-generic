export type JSONReplacerFn = (this: any, key: string, value: any) => any;
const standardReplacer: JSONReplacerFn = (key, value) => {
    if (value instanceof Map) {
        return { __type: "Map", value: [...value] }; // [[k, v], ...]
    }
    if (value instanceof Set) {
        return { __type: "Set", value: [...value] }; // [v, ...]
    }
    return value;
};
export type JSONReviverFn = (this: any, key: string, value: any) => any;
const standardReviver: JSONReviverFn = (key, value) => {
    if (value && typeof value === "object") {
        if (value.__type === "Map") return new Map(value.value);
        if (value.__type === "Set") return new Set(value.value);
    }
    return value;
};

const stringify: typeof JSON.stringify = (value, replacer?, space?) => {
    let rep: JSONReplacerFn | undefined = undefined;
    if (!replacer) {
        rep = standardReplacer;
    }

    return JSON.stringify(value, rep, space);
};

const parse: typeof JSON.parse = (text, reviver?) => {
    let rev: JSONReviverFn | undefined = undefined;
    if (!reviver) {
        rev = standardReviver;
    }

    return JSON.parse(text, rev);
};

export const json: Pick<JSON, "parse" | "stringify"> = {
    stringify,
    parse,
};

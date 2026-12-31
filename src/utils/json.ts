// Needed to infer the overload definitions from the replacer argument to stringify.
export type JSONStringifyReplacer = typeof JSON.stringify extends {
    (value: any, replacer?: infer A, space?: any): string;
    (value: any, replacer?: infer B, space?: any): string;
} ? A | B : never


//why is this iffered as (string | number)[] | null | undefined?

const standardReplacer: JSONStringifyReplacer = (key, value) => {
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
    if (Array.isArray(replacer)) {
        return JSON.stringify(value, replacer, space);              // array overload
    }
    return JSON.stringify(value, replacer ?? standardReplacer, space);  // function overload
};


const parse: typeof JSON.parse = (text, reviver?) => {
    // A custom reviver is used in place of the standard one.
    return JSON.parse(text, reviver ?? standardReviver);
};

export const json: Pick<JSON, "parse" | "stringify"> = {
    stringify,
    parse,
};

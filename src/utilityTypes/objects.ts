import { Empty, Assert, TypeEq } from "./typeTesting";

export type OKey = string | number | symbol;

// Version of pick that lets you have a broader list and only pick it if it is a key of the object.
export type PickBroad<Obj extends {}, P extends OKey> = keyof Obj & P extends never ? never : { [K in keyof Obj & P]: Obj[K] };

type TestPickBroad1 = Empty<PickBroad<{ cat: "foo" }, "dog">>;
type TestPickBroad2 = Assert<TypeEq<PickBroad<{ cat: "foo"; bird: number }, "dog" | "cat">, { cat: "foo" }>>;

// Shared utility types for working with classes and class transformers (mixins).

// The generic type of a class; `InstType` is the type of the class instance.
export type Class<InstType> = new (...args: any[]) => InstType;

// A class transformer maps a class to a class with the SAME instance type, used as
// the building block of the additive `mixinClasses`. Each transformer is checked
// against the base, so it must depend only on the base, never on another mixin.
export type ClassTransformer<BaseClass extends Class<any>> = BaseClass extends Class<infer I> ? (cls: BaseClass) => Class<I> : never;

// Instance members contributed by a single transformer (computed at its own constraint).
export type CTInst<CT extends ClassTransformer<any>> = InstanceType<ReturnType<CT>>;

// The function-typed member names of a type. This will get a union of the method names from a class (or any object).
export type MethodNames<T> = { [K in keyof T]-?: T[K] extends Function ? K : never }[keyof T];

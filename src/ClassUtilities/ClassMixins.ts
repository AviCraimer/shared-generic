//https://www.typescriptlang.org/docs/handbook/mixins.html

// Defines the generic type of a class with the generic argument `Inst` specifying the type of the class instance.
type Class<InstType> = new (...args: any[]) => InstType;

type ClassTransformer<BaseClass extends Class<any>> = BaseClass extends Class<infer I> ? (cls: BaseClass) => Class<I> : never;

// The instance type of a class transformer. These are what need to be intersected in the overloads with 2+ class transformers.
type CTInst<CT extends ClassTransformer<any>> = InstanceType<ReturnType<CT>>;

type ComposedClass<B extends Class<any>, Mixins extends ClassTransformer<any>[]> =
    Mixins extends [infer Head extends ClassTransformer<any>, ...infer Tail extends ClassTransformer<any>[]] ?
        B extends Class<infer I> ?
            ComposedClass<Class<I & CTInst<Head>>, Tail> // fold one mixin in, recurse on the rest
        :   never
    :   B; // no mixins left → base class unchanged

function composeClasses<B extends Class<any>, Mixins extends ClassTransformer<B>[]>(base: B, ...mixins: Mixins): ComposedClass<B, Mixins> {
    return (mixins as Array<(c: Class<any>) => Class<any>>).reduce((cls, mixin) => mixin(cls), base as Class<any>) as ComposedClass<B, Mixins>;
}

// Example
type EdgeList = [string, string][];
type VertexSet = Set<string>;

type GraphData = {
    vertices: VertexSet;
    edges: EdgeList;
};

class GraphBase implements GraphData {
    vertices: VertexSet = new Set();
    edges: EdgeList = [];
}

const ClassModuleCore = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        addEdge(src: string, trg: string) {
            this.edges.push([src, trg]);
            this.vertices.add(src);
            this.vertices.add(trg);
            return this;
        }
        addVertex(id: string) {
            this.vertices.add(id);
            return this;
        }
    };

const ClassModuleA = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        methodA() {
            return this;
        }
    };

const ClassModuleB = <T extends Class<GraphBase & { methodA: Function }>>(PrevClass: T) =>
    class extends PrevClass {
        methodB() {
            return this;
        }
    };

class GraphApp extends ClassModuleB(ClassModuleA(ClassModuleCore(GraphBase))) {}
new GraphApp().addEdge("v1", "v2").methodA().methodB();

const GraphComposeBase = composeClasses(GraphBase);

const GraphCompose2 = composeClasses(GraphBase, ClassModuleCore);

const GraphCompose3 = composeClasses(GraphBase, ClassModuleCore, ClassModuleA, ClassModuleB);

new GraphCompose3().addEdge("v1", "v2").methodA().methodB();

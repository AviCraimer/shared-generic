import { composeClasses, RequiredMethods } from "./composeClasses";
import { Class } from "../utilityTypes/classes";

// ── Fixtures ──
type EdgeList = [string, string][];
type VertexSet = Set<string>;
type GraphData = { vertices: VertexSet; edges: EdgeList };

class GraphBase implements GraphData {
    vertices: VertexSet = new Set();
    edges: EdgeList = [];
}

const Core = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        addEdge(src: string, trg: string) {
            this.edges.push([src, trg]);
            this.vertices.add(src);
            this.vertices.add(trg);
            return this;
        }
    };

const A = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        methodA() {
            return this;
        }
    };

// Dependent transformer: requires every method of `A` to already exist.
const BNeedsA = <T extends Class<GraphBase & RequiredMethods<typeof A>>>(PrevClass: T) =>
    class extends PrevClass {
        methodB() {
            this.methodA(); // valid only because the constraint guarantees methodA
            return this;
        }
    };

describe("composeClasses", () => {
    test("composes in dependency order and chains across all mixins", () => {
        const Graph = composeClasses(GraphBase, Core, A, BNeedsA);
        // Compile-time: methodA must exist by the time BNeedsA runs, and the
        // chain proves the composed type threads `this` through every step.
        const g = new Graph().addEdge("v1", "v2").methodA().methodB();
        expect(g.edges).toEqual([["v1", "v2"]]);
    });

    test("base only returns the base class unchanged", () => {
        expect(new (composeClasses(GraphBase))()).toBeInstanceOf(GraphBase);
    });

    test("throws when a mixin redefines an earlier member", () => {
        const DuplicateAddEdge = <T extends Class<GraphBase>>(PrevClass: T) =>
            class extends PrevClass {
                addEdge(src: string, trg: string) {
                    this.edges.push([src, trg]);
                    return this;
                }
            };
        expect(() => composeClasses(GraphBase, Core, DuplicateAddEdge)).toThrow(/redefines member "addEdge"/);
    });
});

// ── Compile-time negative test ──
// Wrong order (BNeedsA before A) must NOT compile, because methodA is missing
// at the point BNeedsA runs. The directive on the next line asserts the error;
// if the wrong order ever stops erroring, TS flags the directive as unused.
// (Keep prose lines from starting with the bare directive token, or TS reads
// them as real directives.)
// @ts-expect-error BNeedsA requires methodA, which A has not added yet
composeClasses(GraphBase, Core, BNeedsA, A);

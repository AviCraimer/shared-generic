import { mixinClasses } from "./mixinClasses";
import { Class } from "../utilityTypes/classes";

// ── Fixtures: independent transformers, each requiring only the base ──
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
        addVertex(id: string) {
            this.vertices.add(id);
            return this;
        }
    };

const A = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        methodA() {
            return this;
        }
    };

const B = <T extends Class<GraphBase>>(PrevClass: T) =>
    class extends PrevClass {
        methodB() {
            return this;
        }
    };

describe("mixinClasses", () => {
    test("merges independent mixins; the instance has every member and chains across all of them", () => {
        const Graph = mixinClasses(GraphBase, Core, A, B);
        // The chain below is also a compile-time check that the composed type
        // carries addEdge, methodA and methodB and threads `this`.
        const g = new Graph().addEdge("v1", "v2").methodA().methodB();
        g.addVertex("v3");

        expect(g.edges).toEqual([["v1", "v2"]]);
        expect(g.vertices.has("v1")).toBe(true);
        expect(g.vertices.has("v3")).toBe(true);
    });

    test("order does not matter — it is a commutative merge", () => {
        const g = new (mixinClasses(GraphBase, B, A, Core))().addEdge("a", "b").methodA().methodB();
        expect(g.edges).toEqual([["a", "b"]]);
    });

    test("base only returns the base class unchanged", () => {
        const Graph = mixinClasses(GraphBase);
        expect(new Graph()).toBeInstanceOf(GraphBase);
    });

    test("throws when two mixins define the same member", () => {
        const DuplicateA = <T extends Class<GraphBase>>(PrevClass: T) =>
            class extends PrevClass {
                methodA() {
                    return this;
                }
            };
        expect(() => mixinClasses(GraphBase, A, DuplicateA)).toThrow(/redefines member "methodA"/);
    });
});

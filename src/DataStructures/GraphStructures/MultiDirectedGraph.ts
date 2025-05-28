import { getSequentialKey, getUniqueIntGenerator, hash, Hashable, HashString } from "../../utils";
import { RelationMap } from "../MapStructures/RelationMap";

type VertexID = string;
type EdgeID = string;

type EdgeConstructor<EData extends Hashable> = {
    source: VertexID;
    target: VertexID;
    data: EData;
};

export class MultiGraph<EData extends Hashable, VData extends Hashable> {
    private getEdgeID = getSequentialKey("E_");
    private getVertexID = getSequentialKey("V_");

    // TODO: Really, I should be using FiberMap for source and target. This would gaurentee a single mapping from edge to its source and target. I need to updated the FiberMap data structure and test it.
    private sourceRel: RelationMap<EdgeID, VertexID> = new RelationMap();
    private targetRel: RelationMap<EdgeID, VertexID> = new RelationMap();
    private dataHashToElement: RelationMap<HashString, EdgeID | VertexID> = new RelationMap();
    private hashToData: RelationMap<HashString, EData | VData> = new RelationMap();

    constructor(vertices: VData[], edges: EdgeConstructor<EData>[]) {
        this.addVertices(vertices);
        this.addEdges(edges);
    }

    addVertex(data: VData) {
        const id = this.getVertexID();

        const vDataHash = hash(data);
        this.dataHashToElement.addPair(vDataHash, id);
        this.hashToData.addPair(vDataHash, data);
        this.sourceRel.addSecond(id);
        this.targetRel.addSecond(id);
    }

    addVertices(data: VData[]) {
        data.forEach((d) => {
            this.addVertex(d);
        });
    }

    hasVertex(id: VertexID) {
        // Vertices are always added to both the sourceRel and targetRel so we only have to check one.
        return this.sourceRel.hasSecond(id);
    }

    // Adds an edge if the two vertices are already in the graph
    addEdge(edgeConstructor: EdgeConstructor<EData>) {
        const { source, target, data } = edgeConstructor;

        if (this.hasVertex(source) && this.hasVertex(target)) {
            const id = this.getEdgeID();
            const dataHash = hash(data);
            this.dataHashToElement.addPair(dataHash, id);
            this.hashToData.addPair(dataHash, data);
            this.sourceRel.addPair(id, source);
            this.targetRel.addPair(id, target);
            return id;
        } else {
            return false;
        }
    }

    // Adds multiple edges. If strict mode is selected it does not add any edges unless it can add all edges.
    addEdges(edges: EdgeConstructor<EData>[], strict: boolean = false) {
        if (strict) {
            const hasVertices = edges.every((e) => this.hasVertex(e.source) && this.hasVertex(e.target));
            if (!hasVertices) {
                return false;
            }
        }
        edges.forEach((e) => {
            this.addEdge(e);
        });
    }

    getByData(data: EData | VData) {
        return this.dataHashToElement.get(hash(data));
    }
    // Hashes data and retrievs all edges labeled with that data
    // Only returns a Set object if there is at least one edge
    getEdgesByData(data: EData): Set<EdgeID> | undefined {
        const elements = this.getByData(data);
        return elements ? new Set([...elements].filter((e) => e.startsWith("E"))) : undefined;
    }

    getVerticesByData(data: VData): Set<VertexID> | undefined {
        const elements = this.getByData(data);
        return elements ? new Set([...elements].filter((e) => e.startsWith("E"))) : undefined;
    }

    // This works, but is kind of ugly. The issue is that source and target are really functional mappings so they should use the FiberMap data structure.
    getSourceTarget(id: EdgeID): { source: VertexID; target: VertexID } | undefined {
        const source = [...(this.sourceRel.get(id) ?? [])][0];
        const target = [...(this.targetRel.get(id) ?? [])][0];

        return source && target ? { source, target } : undefined;
    }

    getEdges(id: VertexID): { inward: Set<EdgeID>; outward: Set<EdgeID> } | undefined {
        const inward = this.sourceRel.getSecond(id);
        const outward = this.targetRel.getSecond(id);

        return inward && outward ? { inward, outward } : undefined;
    }
}

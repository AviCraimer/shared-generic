import { TypeEq, Assert } from "./../utilityTypes/typeTesting";
import { traverseBottomUp } from "./objectTraversal";

type ChildrenTree = {
    order: number;
    children: ChildrenTree[];
};

type ComponentsTree = {
    order: number;
    components: ComponentsTree[];
};

describe("traverseBottomUp", () => {
    const bottomUpTree: ChildrenTree = {
        order: 6,
        children: [
            {
                order: 4,
                children: [
                    { order: 1, children: [] },
                    { order: 2, children: [] },
                ],
            },
            {
                order: 5,
                children: [{ order: 3, children: [] }],
            },
        ],
    };

    const bottomUpComponentsTree: ComponentsTree = {
        order: 6,
        components: [
            {
                order: 4,
                components: [
                    { order: 1, components: [] },
                    { order: 2, components: [] },
                ],
            },
            {
                order: 5,
                components: [{ order: 3, components: [] }],
            },
        ],
    };

    const bottomUpChildren = traverseBottomUp("children");
    //Traversal function for "components" key
    const bottomUpComponents = traverseBottomUp("components");

    // Type level tests
    type InferChildrenTree = Parameters<typeof bottomUpChildren<ChildrenTree>>[0];
    type InferComponentsTree = Parameters<typeof bottomUpComponents<ComponentsTree>>[0];
    type Test1 = Assert<TypeEq<InferChildrenTree, ChildrenTree>>;
    type Test2 = Assert<TypeEq<InferComponentsTree, ComponentsTree>>;

    test("should traverse the tree in bottom-up order", () => {
        const traversedNodes: [ChildrenTree, ChildrenTree | undefined][] = [];
        const sideEffect = (node: ChildrenTree, parent: ChildrenTree | undefined) => {
            traversedNodes.push([node, parent]);
        };

        expect(bottomUpChildren(bottomUpTree, sideEffect)).toEqual(traversedNodes);
        expect(traversedNodes.map(([n]) => n.order)).toEqual([1, 2, 3, 4, 5, 6]);

        // Check it works for the tree using the alternative key "components"
        expect(bottomUpComponents(bottomUpComponentsTree).map(([n]) => n.order)).toEqual([1, 2, 3, 4, 5, 6]);
    });

    test("Correct ParentChild Relationships", () => {
        const parentChildList = bottomUpChildren(bottomUpTree);

        parentChildList.forEach(([node, parent]) => {
            // We exclude the root which has no parent.
            if (node !== bottomUpTree) {
                expect(parent!.children.includes(node)).toBe(true);
            }
        });
    });

    test("works with different children key", () => {});
});

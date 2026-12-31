/**
 * Visits every node of a tree level by level, from the deepest level up to the root, and left to right within a level.
 * When a node is visited, every node on a deeper level has already been visited. This covers its own children and also the children of its siblings,
 * which a depth-first traversal would not guarantee.
 */
export const traverseBottomUp =
    <ChildrenKey extends string>(childrenKey: ChildrenKey) =>
    <T extends { [Key in ChildrenKey]: T[] }>(root: T, sideEffect?: (current: T, parent: T | undefined) => void): [node: T, parentNode: T | undefined][] => {
        type NodeList = [node: T, parentNode: T | undefined][];
        const stack: NodeList = [[root, undefined]];
        const result: NodeList = [];

        // We walk the tree breadth first from the root, right to left, and add each node to the start of the result. This reverses the walk into bottom-up order.
        while (stack.length > 0) {
            // Stack has length > 0 to pop will always produce a result.
            const [currentNode, currentNodeParent] = stack.pop()!;

            // Add to the start of the the array
            result.unshift([currentNode, currentNodeParent]);
            const children = currentNode[childrenKey];
            for (let i = children.length - 1; i >= 0; i--) {
                stack.unshift([children[i], currentNode]);
            }
        }

        if (sideEffect) {
            for (const [node, parentNode] of result) {
                sideEffect(node, parentNode);
            }
        }
        return result;
    };

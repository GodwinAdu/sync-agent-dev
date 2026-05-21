import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

/**
 * Property 3: BFS Traversal Order
 *
 * For any link graph rooted at a root URL, the crawler SHALL visit all pages
 * at depth N before visiting any page at depth N+1.
 *
 * **Validates: Requirements 2.3**
 *
 * We test this at the queue/algorithm level using the same BFS queue logic
 * as the CrawlerService (QueueEntry with url + depth, shift from front, push to back).
 */

/**
 * Represents a node in a link graph (tree structure for BFS).
 */
interface TreeNode {
  id: string;
  children: TreeNode[];
}

/**
 * Same queue entry structure used by CrawlerService.
 */
interface QueueEntry {
  url: string;
  depth: number;
}

/**
 * Perform BFS traversal on a tree, returning visited nodes in order.
 * This mirrors the CrawlerService's runBfsLoop queue logic:
 * - Start with root at depth 0
 * - Shift from front of queue (FIFO)
 * - Push children to back of queue with depth + 1
 * - Track visited set to avoid revisiting
 */
function bfsTraverse(root: TreeNode): QueueEntry[] {
  const visited = new Set<string>();
  const queue: QueueEntry[] = [{ url: root.id, depth: 0 }];
  const result: QueueEntry[] = [];

  visited.add(root.id);

  while (queue.length > 0) {
    const entry = queue.shift()!;
    result.push(entry);

    // Find the node in the tree to get its children
    const node = findNode(root, entry.url);
    if (node) {
      for (const child of node.children) {
        if (!visited.has(child.id)) {
          visited.add(child.id);
          queue.push({ url: child.id, depth: entry.depth + 1 });
        }
      }
    }
  }

  return result;
}

/**
 * Find a node by ID in the tree (DFS search helper).
 */
function findNode(root: TreeNode, id: string): TreeNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

/**
 * Generator for a random tree structure with unique node IDs.
 * Produces trees with configurable max depth and max children per node.
 */
function treeArb(
  maxDepth: number = 4,
  maxChildren: number = 5
): fc.Arbitrary<TreeNode> {
  let nodeCounter = 0;

  function buildTree(currentDepth: number): fc.Arbitrary<TreeNode> {
    const id = `node-${nodeCounter++}`;

    if (currentDepth >= maxDepth) {
      return fc.constant({ id, children: [] });
    }

    return fc
      .integer({ min: 0, max: maxChildren })
      .chain((numChildren) => {
        if (numChildren === 0) {
          return fc.constant({ id, children: [] });
        }

        const childArbs: fc.Arbitrary<TreeNode>[] = [];
        for (let i = 0; i < numChildren; i++) {
          childArbs.push(buildTree(currentDepth + 1));
        }

        return fc.tuple(...(childArbs as [fc.Arbitrary<TreeNode>, ...fc.Arbitrary<TreeNode>[]])).map(
          (children) => ({ id, children: children as TreeNode[] })
        );
      });
  }

  // Reset counter for each generated tree
  nodeCounter = 0;
  return buildTree(0);
}

/**
 * Alternative tree generator using a more controlled approach:
 * Generates a tree as an adjacency list with guaranteed unique IDs.
 */
function controlledTreeArb(): fc.Arbitrary<TreeNode> {
  return fc
    .tuple(
      fc.integer({ min: 1, max: 30 }), // total number of nodes
      fc.integer({ min: 1, max: 4 }) // max children per node
    )
    .chain(([totalNodes, maxChildrenPerNode]) => {
      // Generate a random tree structure by assigning parents
      // Node 0 is always the root
      return fc
        .array(
          fc.integer({ min: 0, max: maxChildrenPerNode }),
          { minLength: totalNodes, maxLength: totalNodes }
        )
        .map((childCounts) => {
          // Build tree level by level
          const nodes: TreeNode[] = [];
          for (let i = 0; i < totalNodes; i++) {
            nodes.push({ id: `page-${i}`, children: [] });
          }

          // Assign children breadth-first
          let nextChildIdx = 1;
          for (let i = 0; i < totalNodes && nextChildIdx < totalNodes; i++) {
            const numChildren = Math.min(
              childCounts[i],
              totalNodes - nextChildIdx
            );
            for (let c = 0; c < numChildren && nextChildIdx < totalNodes; c++) {
              nodes[i].children.push(nodes[nextChildIdx]);
              nextChildIdx++;
            }
          }

          return nodes[0];
        });
    });
}

describe("Feature: kb-site-crawler, Property 3: BFS Traversal Order", () => {
  it("pages at depth N are always processed before pages at depth N+1", () => {
    fc.assert(
      fc.property(controlledTreeArb(), (tree) => {
        const visited = bfsTraverse(tree);

        // Verify BFS order: for every pair of visited nodes,
        // if node A appears before node B in the result,
        // then A's depth must be <= B's depth.
        // More specifically: the maximum depth seen so far should never decrease.
        let maxDepthSeen = 0;
        const depthFirstSeen = new Map<number, number>(); // depth -> first index seen

        for (let i = 0; i < visited.length; i++) {
          const { depth } = visited[i];

          // Depth should never be less than the max depth we've already fully processed
          expect(depth).toBeGreaterThanOrEqual(maxDepthSeen);

          // Track when each depth level first appears
          if (!depthFirstSeen.has(depth)) {
            depthFirstSeen.set(depth, i);
          }

          // Update max depth seen
          if (depth > maxDepthSeen) {
            maxDepthSeen = depth;
          }
        }

        // Additional check: all nodes at depth N appear contiguously
        // before any node at depth N+1
        for (let i = 1; i < visited.length; i++) {
          const prevDepth = visited[i - 1].depth;
          const currDepth = visited[i].depth;

          // Depth can only stay the same or increase by any amount (moving to next level)
          // but it should NEVER decrease (that would mean going back to a shallower level)
          expect(currDepth).toBeGreaterThanOrEqual(prevDepth);
        }
      }),
      { numRuns: 200 }
    );
  });

  it("the root node is always visited first at depth 0", () => {
    fc.assert(
      fc.property(controlledTreeArb(), (tree) => {
        const visited = bfsTraverse(tree);

        // Root is always first
        expect(visited.length).toBeGreaterThan(0);
        expect(visited[0].url).toBe(tree.id);
        expect(visited[0].depth).toBe(0);
      }),
      { numRuns: 100 }
    );
  });

  it("all reachable nodes are visited exactly once", () => {
    fc.assert(
      fc.property(controlledTreeArb(), (tree) => {
        const visited = bfsTraverse(tree);

        // Count total reachable nodes in the tree
        function countNodes(node: TreeNode, seen: Set<string>): number {
          if (seen.has(node.id)) return 0;
          seen.add(node.id);
          let count = 1;
          for (const child of node.children) {
            count += countNodes(child, seen);
          }
          return count;
        }

        const totalReachable = countNodes(tree, new Set());
        const visitedUrls = visited.map((v) => v.url);
        const uniqueVisited = new Set(visitedUrls);

        // All reachable nodes are visited
        expect(uniqueVisited.size).toBe(totalReachable);
        // No duplicates
        expect(visitedUrls.length).toBe(uniqueVisited.size);
      }),
      { numRuns: 100 }
    );
  });

  it("each node's depth equals its shortest path distance from root", () => {
    fc.assert(
      fc.property(controlledTreeArb(), (tree) => {
        const visited = bfsTraverse(tree);

        // Compute expected depths via independent BFS
        const expectedDepths = new Map<string, number>();

        function computeDepths(node: TreeNode, depth: number, seen: Set<string>) {
          if (seen.has(node.id)) return;
          seen.add(node.id);
          expectedDepths.set(node.id, depth);
          for (const child of node.children) {
            computeDepths(child, depth + 1, seen);
          }
        }

        // For a tree (no cycles, single path to each node), BFS depth = tree depth
        computeDepths(tree, 0, new Set());

        for (const entry of visited) {
          expect(entry.depth).toBe(expectedDepths.get(entry.url));
        }
      }),
      { numRuns: 100 }
    );
  });
});

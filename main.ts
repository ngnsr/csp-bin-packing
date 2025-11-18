import { BinPackingCSP, Heuristic, drawPlacementNode } from "./binpacking.js";

const items = [
  { id: 1, w: 3, h: 2 },
  { id: 2, w: 2, h: 3 },
  { id: 3, w: 1, h: 4 },
  { id: 4, w: 2, h: 2 },
  { id: 5, w: 1, h: 1 },
  { id: 6, w: 2, h: 5 },
];

const W = 6;
const H = 6;

const csp = new BinPackingCSP(W, H, items, Heuristic.MRV);
const result = csp.solve();

console.log("Best score:", result.score);
console.log("Placement:", result.placement);

drawPlacementNode(W, H, items, result.placement, "binpacking.png");

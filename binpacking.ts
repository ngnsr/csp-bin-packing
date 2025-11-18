import { createCanvas } from "canvas";
import * as fs from "fs";

export type Item = {
  readonly id: number;
  readonly w: number;
  readonly h: number;
};
export type Position = { readonly x: number; readonly y: number };
export type Placement = Position | null;

export enum Heuristic {
  MRV,
  DEGREE,
}

export class BinPackingCSP {
  readonly W: number;
  readonly H: number;
  readonly items: Item[];
  domain: Position[][];
  placement: Placement[];
  bestScore = -Infinity;
  bestPlacement: Placement[] = [];
  heuristic: Heuristic;

  constructor(
    W: number,
    H: number,
    items: Item[],
    heuristic: Heuristic = Heuristic.MRV
  ) {
    this.W = W;
    this.H = H;
    this.items = [...items];
    this.domain = this.items.map((item) => this.generateInitialPositions(item));
    this.placement = this.items.map(() => null);
    this.heuristic = heuristic;
  }

  private generateInitialPositions(item: Item): Position[] {
    const arr: Position[] = [];
    for (let x = 0; x <= this.W - item.w; x++) {
      for (let y = 0; y <= this.H - item.h; y++) arr.push({ x, y });
    }
    return arr;
  }

  private overlaps(aPos: Position, a: Item, bPos: Position, b: Item): boolean {
    return !(
      aPos.x + a.w <= bPos.x ||
      bPos.x + b.w <= aPos.x ||
      aPos.y + a.h <= bPos.y ||
      bPos.y + b.h <= aPos.y
    );
  }

  private chooseVariable(): number | null {
    return this.heuristic === Heuristic.MRV
      ? this.chooseMRV()
      : this.chooseDegree();
  }

  private chooseMRV(): number | null {
    let best: number | null = null,
      bestSize = Infinity;
    for (let i = 0; i < this.items.length; i++) {
      if (this.placement[i] !== null) continue;
      const size = this.domain[i].length;
      if (size < bestSize) {
        bestSize = size;
        best = i;
      }
    }
    return best;
  }

  private chooseDegree(): number | null {
    let best: number | null = null,
      maxDegree = -1;
    for (let i = 0; i < this.items.length; i++) {
      if (this.placement[i] !== null) continue;
      let degree = 0,
        item = this.items[i];
      for (let j = 0; j < this.items.length; j++) {
        if (i === j || this.placement[j] !== null) continue;
        const other = this.items[j];
        for (const p of this.domain[j]) {
          if (this.overlaps({ x: 0, y: 0 }, item, p, other)) {
            degree++;
            break;
          }
        }
      }
      if (degree > maxDegree) {
        maxDegree = degree;
        best = i;
      }
    }
    return best;
  }

  solve() {
    this.backtrack(0);
    return { score: this.bestScore, placement: this.bestPlacement };
  }

  private backtrack(currentScore: number) {
    if (this.placement.every((p) => p !== null)) {
      if (currentScore > this.bestScore) {
        this.bestScore = currentScore;
        this.bestPlacement = [...this.placement];
      }
      return;
    }

    const varIndex = this.chooseVariable();
    if (varIndex === null) return;
    const dom = this.domain[varIndex],
      item = this.items[varIndex];

    const sortedDom = [...dom].sort((a, b) => {
      const conflictsA = this.countConflicts(a, varIndex);
      const conflictsB = this.countConflicts(b, varIndex);
      return conflictsA - conflictsB;
    });

    for (const pos of sortedDom) {
      this.placement[varIndex] = pos;
      const removed: Map<number, Position[]> = new Map();
      let conflict = false;

      for (let j = 0; j < this.items.length; j++) {
        if (j === varIndex || this.placement[j] !== null) continue;
        const other = this.items[j],
          toRemove: Position[] = [];
        for (const p of this.domain[j]) {
          if (this.overlaps(pos, item, p, other)) toRemove.push(p);
        }
        if (toRemove.length > 0) {
          removed.set(j, toRemove);
          this.domain[j] = this.domain[j].filter((p) => !toRemove.includes(p));
        }
        if (this.domain[j].length === 0) {
          conflict = true;
          break;
        }
      }

      if (!conflict) this.backtrack(currentScore + 1);

      this.placement[varIndex] = null;
      for (const [j, list] of removed.entries()) this.domain[j].push(...list);
    }
  }

  // LCV
  private countConflicts(pos: Position, varIndex: number): number {
    let count = 0;
    const item = this.items[varIndex];
    for (let j = 0; j < this.items.length; j++) {
      if (j === varIndex || this.placement[j] !== null) continue;
      const other = this.items[j];
      for (const p of this.domain[j]) {
        if (this.overlaps(pos, item, p, other)) {
          count++;
        }
      }
    }
    return count;
  }
}

// Node canvas visualization
export function drawPlacementNode(
  W: number,
  H: number,
  items: Item[],
  placement: Placement[],
  fileName: string = "output.png"
) {
  const canvas = createCanvas(600, 400);
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "black";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, canvas.width, canvas.height);

  const cellW = canvas.width / W;
  const cellH = canvas.height / H;

  const colors = [
    "#e6194b",
    "#3cb44b",
    "#ffe119",
    "#4363d8",
    "#f58231",
    "#911eb4",
    "#46f0f0",
  ];

  for (let i = 0; i < items.length; i++) {
    const p = placement[i];
    if (!p) continue;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(
      p.x * cellW,
      p.y * cellH,
      items[i].w * cellW,
      items[i].h * cellH
    );
    ctx.strokeStyle = "black";
    ctx.lineWidth = 1;
    ctx.strokeRect(
      p.x * cellW,
      p.y * cellH,
      items[i].w * cellW,
      items[i].h * cellH
    );
    ctx.fillStyle = "black";
    ctx.fillText(`${items[i].id}`, p.x * cellW + 2, p.y * cellH + 12);
  }

  const out = fs.createWriteStream(fileName);
  const stream = canvas.createPNGStream();
  stream.on("data", (chunk: Buffer) => out.write(chunk));
  stream.on("end", () => out.end());
  stream.on("error", (err: Error) => {
    out.destroy(err);
    console.error("PNG stream error:", err);
  });
  out.on("error", (err: Error) => {
    console.error("Write stream error:", err);
  });
  out.on("finish", () => console.log(`Saved image to ${fileName}`));
}

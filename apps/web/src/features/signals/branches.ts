// The branches a voice grows into: one data model each, and a prototype built from that model.
// Demo data for Callwell. Branch C adds nothing: it keeps the Specialist table the factory built first. Every voice grows the same three branches for now.

export type BranchId = "a" | "b" | "c";

// One piece of the model, read left to right: an object (new ones are marked) or the line between two.
type ModelPart = { entity: string; added?: boolean } | { relation: string };

export type Branch = {
  id: BranchId;
  letter: string;
  model: ModelPart[];
  // Null when the branch is struck: a struck branch is not scored.
  rice: number | null;
  struck: boolean;
};

export const branches: [Branch, Branch, Branch] = [
  {
    id: "a",
    letter: "A",
    model: [
      { entity: "Call" },
      { relation: "1 ── N" },
      { entity: "Answer", added: true },
      { relation: "cites" },
      { entity: "Policy" },
    ],
    rice: 540,
    struck: false,
  },
  {
    id: "b",
    letter: "B",
    model: [{ entity: "Call" }, { relation: "+" }, { entity: "answer_text", added: true }],
    rice: 210,
    struck: false,
  },
  {
    id: "c",
    letter: "C",
    model: [{ entity: "Call" }, { relation: "→" }, { entity: "Specialist" }],
    rice: null,
    struck: true,
  },
];

export const firstBranch: BranchId = "a";

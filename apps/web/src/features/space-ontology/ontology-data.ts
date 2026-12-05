// The shape the viewer draws. A placeholder until the objects and relations come from D1 (ADR 0028).

// Who works with the object: the person using the product, the person running it, or nobody (the system).
export type Actor = "user" | "admin" | "auto";

export type OntologyField = {
  name: string;
  // Shown in the standard detail level. The full level shows every field.
  key: boolean;
};

export type OntologyObject = {
  id: string;
  name: string;
  sub: string;
  group: string;
  actor: Actor;
  fields: OntologyField[];
};

export type OntologyRelation = {
  from: string;
  to: string;
  label: string;
  fromCard: string;
  toCard: string;
};

export type OntologyData = {
  groups: { id: string; name: string }[];
  objects: OntologyObject[];
  relations: OntologyRelation[];
};

// Neutral dummy data: no product or business terms. Replace it with real data.
export const SAMPLE_ONTOLOGY: OntologyData = {
  groups: [
    { id: "g1", name: "グループ1" },
    { id: "g2", name: "グループ2" },
    { id: "g3", name: "グループ3" },
    { id: "g4", name: "グループ4" },
  ],
  objects: [
    {
      id: "a",
      name: "オブジェクトA",
      sub: "サブタイトルA",
      group: "g1",
      actor: "user",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: true },
        { name: "項目3", key: false },
        { name: "項目4", key: false },
      ],
    },
    {
      id: "b",
      name: "オブジェクトB",
      sub: "サブタイトルB",
      group: "g1",
      actor: "user",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "c",
      name: "オブジェクトC",
      sub: "サブタイトルC",
      group: "g1",
      actor: "admin",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: true },
        { name: "項目3", key: false },
        { name: "項目4", key: false },
        { name: "項目5", key: false },
      ],
    },
    {
      id: "d",
      name: "オブジェクトD",
      sub: "サブタイトルD",
      group: "g1",
      actor: "auto",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
      ],
    },
    {
      id: "e",
      name: "オブジェクトE",
      sub: "サブタイトルE",
      group: "g1",
      actor: "user",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "f",
      name: "オブジェクトF",
      sub: "サブタイトルF",
      group: "g2",
      actor: "admin",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: true },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "g",
      name: "オブジェクトG",
      sub: "サブタイトルG",
      group: "g2",
      actor: "user",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
        { name: "項目3", key: false },
        { name: "項目4", key: false },
      ],
    },
    {
      id: "h",
      name: "オブジェクトH",
      sub: "サブタイトルH",
      group: "g2",
      actor: "auto",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
      ],
    },
    {
      id: "i",
      name: "オブジェクトI",
      sub: "サブタイトルI",
      group: "g2",
      actor: "admin",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: true },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "j",
      name: "オブジェクトJ",
      sub: "サブタイトルJ",
      group: "g2",
      actor: "user",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
      ],
    },
    {
      id: "k",
      name: "オブジェクトK",
      sub: "サブタイトルK",
      group: "g3",
      actor: "auto",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "l",
      name: "オブジェクトL",
      sub: "サブタイトルL",
      group: "g3",
      actor: "admin",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: true },
        { name: "項目3", key: false },
        { name: "項目4", key: false },
      ],
    },
    {
      id: "m",
      name: "オブジェクトM",
      sub: "サブタイトルM",
      group: "g3",
      actor: "user",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
      ],
    },
    {
      id: "n",
      name: "オブジェクトN",
      sub: "サブタイトルN",
      group: "g3",
      actor: "auto",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "o",
      name: "オブジェクトO",
      sub: "サブタイトルO",
      group: "g3",
      actor: "admin",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
      ],
    },
    {
      id: "p",
      name: "オブジェクトP",
      sub: "サブタイトルP",
      group: "g4",
      actor: "user",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: true },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "q",
      name: "オブジェクトQ",
      sub: "サブタイトルQ",
      group: "g4",
      actor: "admin",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
        { name: "項目3", key: false },
      ],
    },
    {
      id: "r",
      name: "オブジェクトR",
      sub: "サブタイトルR",
      group: "g4",
      actor: "auto",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
      ],
    },
    {
      id: "s",
      name: "オブジェクトS",
      sub: "サブタイトルS",
      group: "g4",
      actor: "auto",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
        { name: "項目3", key: false },
        { name: "項目4", key: false },
      ],
    },
    {
      id: "t",
      name: "オブジェクトT",
      sub: "サブタイトルT",
      group: "g4",
      actor: "admin",
      fields: [
        { name: "項目1", key: true },
        { name: "項目2", key: false },
      ],
    },
  ],
  relations: [
    { from: "a", to: "b", label: "関係1", fromCard: "1", toCard: "0..n" },
    { from: "a", to: "f", label: "関係2", fromCard: "1", toCard: "1" },
    { from: "b", to: "c", label: "関係3", fromCard: "0..n", toCard: "1" },
    { from: "b", to: "g", label: "関係4", fromCard: "1", toCard: "0..n" },
    { from: "c", to: "d", label: "関係5", fromCard: "1", toCard: "1" },
    { from: "c", to: "k", label: "関係6", fromCard: "1", toCard: "0..n" },
    { from: "d", to: "a", label: "関係7", fromCard: "0..n", toCard: "1" },
    { from: "e", to: "j", label: "関係8", fromCard: "1", toCard: "0..n" },
    { from: "f", to: "g", label: "関係9", fromCard: "1", toCard: "1..n" },
    { from: "f", to: "h", label: "関係10", fromCard: "1", toCard: "0..1" },
    { from: "g", to: "i", label: "関係11", fromCard: "0..n", toCard: "1" },
    { from: "g", to: "l", label: "関係12", fromCard: "1", toCard: "0..n" },
    { from: "h", to: "k", label: "関係13", fromCard: "1", toCard: "0..n" },
    { from: "i", to: "m", label: "関係14", fromCard: "1", toCard: "0..n" },
    { from: "j", to: "a", label: "関係15", fromCard: "0..n", toCard: "1" },
    { from: "k", to: "n", label: "関係16", fromCard: "1", toCard: "1" },
    { from: "l", to: "o", label: "関係17", fromCard: "0..n", toCard: "1" },
    { from: "m", to: "p", label: "関係18", fromCard: "1", toCard: "0..n" },
    { from: "n", to: "r", label: "関係19", fromCard: "1", toCard: "0..n" },
    { from: "o", to: "q", label: "関係20", fromCard: "1", toCard: "1" },
    { from: "p", to: "s", label: "関係21", fromCard: "1", toCard: "0..n" },
    { from: "q", to: "t", label: "関係22", fromCard: "1", toCard: "0..n" },
    { from: "r", to: "s", label: "関係23", fromCard: "0..n", toCard: "1" },
  ],
};

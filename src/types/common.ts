export type Attribute =
  | "fire"
  | "water"
  | "wind"
  | "earth"
  | "heat"
  | "ice"
  | "thunder"
  | "poison"
  | "none";

export const attributeLabels: Record<Attribute, string> = {
  fire: "炎",
  water: "水",
  wind: "風",
  earth: "土",
  heat: "熱",
  ice: "氷",
  thunder: "雷",
  poison: "毒",
  none: "無",
};

export const attributeOrder: Attribute[] = [
  "fire",
  "water",
  "wind",
  "earth",
  "heat",
  "ice",
  "thunder",
  "poison",
  "none",
];

export type Gender = "male" | "female" | "none" | "unknown";

export const genderLabels: Record<Gender, string> = {
  male: "男性",
  female: "女性",
  none: "無性",
  unknown: "不明",
};

export type TeamSide = "ally" | "enemy";

export const teamSideLabels: Record<TeamSide, string> = {
  ally: "チームA",
  enemy: "チームB",
};

export type Position = "leader" | "left" | "right";

export const positionLabels: Record<Position, string> = {
  leader: "リーダー",
  left: "左",
  right: "右",
};

export type UnitId = string;

export type SkillId = string;

export type Species =
  | "dragon"
  | "slime"
  | "machine"
  | "knight"
  | "mage"
  | "plant"
  | "insect"
  | "demon"
  | "undead"
  | "angel"
  | "beast"
  | "aquatic"
  | "mythical_beast"
  | "flame"
  | "gnome";

export const speciesLabels: Record<Species, string> = {
  dragon: "ドラゴン",
  slime: "スライム",
  machine: "機械",
  knight: "騎士",
  mage: "魔法使い",
  plant: "植物",
  insect: "昆虫",
  demon: "悪魔",
  undead: "アンデッド",
  angel: "天使",
  beast: "獣",
  aquatic: "水族",
  mythical_beast: "幻獣",
  flame: "火族",
  gnome: "土族",
};

export type ItemId = string;

export type TargetTeam = "self_team" | "opponent_team";

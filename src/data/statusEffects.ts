import type {
  StatusEffectDefinition,
  StatusEffectId,
} from "../types/statusEffect";

export const statusEffectDefinitions: Record<
  StatusEffectId,
  StatusEffectDefinition
> = {
  paralysis: {
    id: "paralysis",
    name: "麻痺",
    category: "harmful",
    defaultDuration: 1,
  },

  poison: {
    id: "poison",
    name: "毒",
    category: "harmful",
    defaultDuration: 99,
  },

  confusion: {
    id: "confusion",
    name: "混乱",
    category: "harmful",
    defaultDuration: 1,
  },

  brainwash: {
    id: "brainwash",
    name: "洗脳",
    category: "harmful",
    defaultDuration: 1,
  },

  seal_physical: {
    id: "seal_physical",
    name: "物理封印",
    category: "harmful",
    defaultDuration: 3,
  },

  seal_magic: {
    id: "seal_magic",
    name: "魔法封印",
    category: "harmful",
    defaultDuration: 3,
  },

  seal_breath: {
    id: "seal_breath",
    name: "ブレス封印",
    category: "harmful",
    defaultDuration: 3,
  },

  seal_change_reel: {
    id: "seal_change_reel",
    name: "リール移動封印",
    category: "harmful",
    defaultDuration: 1,
  },

  counter: {
    id: "counter",
    name: "カウンター",
    category: "except",
    defaultDuration: 3,
  },

  charged_attack: {
    id: "charged_attack",
    name: "チャージ攻撃",
    category: "except",
    defaultDuration: 2,
  },
  heal_block: {
    id: "heal_block",
    name: "回復無効",
    category: "harmful",
    defaultDuration: 3,
  },
  frostbite: {
    id: "frostbite",
    name: "凍傷",
    category: "harmful",
    defaultDuration: 3,
  },
  damage_chain: {
    id: "damage_chain",
    name: "ダメージチェーン",
    category: "harmful",
    defaultDuration: 2,
  },
  strong_poison: {
    id: "strong_poison",
    name: "猛毒",
    category: "harmful",
    defaultDuration: 99,
  },
  blessing: {
    id: "blessing",
    name: "加護",
    category: "benefit",
    defaultDuration: 99,
  },

  curse: {
    id: "curse",
    name: "呪い",
    category: "harmful",
    defaultDuration: 2,
  },
  attack_change: {
    id: "attack_change",
    name: "攻撃変化",
    category: "benefit",
    defaultDuration: 99,
  },

  speed_change: {
    id: "speed_change",
    name: "素早さ変化",
    category: "benefit",
    defaultDuration: 99,
  },

  defense_change: {
    id: "defense_change",
    name: "防御変化",
    category: "harmful",
    defaultDuration: 3,
  },

  trance: {
    id: "trance",
    name: "トランス",
    category: "harmful",
    defaultDuration: 3,
  },
  instant_death_immunity: {
    id: "instant_death_immunity",
    name: "即死無効",
    category: "benefit",
    defaultDuration: 99,
  },
  immunity: {
    id: "immunity",
    name: "免疫",
    category: "benefit",
    defaultDuration: 99,
  },
  cover: {
    id: "cover",
    name: "かばう",
    category: "except",
    defaultDuration: 2,
  },

  command_change: {
    id: "command_change",
    name: "コマンド変化",
    category: "except",
    defaultDuration: 3,
  },

  pursuit: {
    id: "pursuit",
    name: "追撃",
    category: "harmful",
    defaultDuration: 99,
  },

  petrification: {
    id: "petrification",
    name: "石化",
    category: "harmful",
    defaultDuration: 99,
  },

  white_mist: {
    id: "white_mist",
    name: "ホワイトミスト",
    category: "benefit",
    defaultDuration: 3,
  },
};

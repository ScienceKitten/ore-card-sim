import type {
  Attribute,
  SkillId,
  Gender,
  Species,
  TargetTeam,
  UnitId,
} from "./common";
import type {
  StatusEffectCategory,
  StatusEffectId,
  StatusEffectParams,
} from "./statusEffect";

export type SkillCategory =
  | "physical"
  | "magic"
  | "breath"
  | "change_reel"
  | "none";

export const skillCategoryLabels: Record<SkillCategory, string> = {
  physical: "物理",
  magic: "魔法",
  breath: "ブレス",
  change_reel: "移動",
  none: "無",
};

export const skillCategoryOrder: SkillCategory[] = [
  "physical",
  "magic",
  "breath",
  "change_reel",
  "none",
];

export interface SkillDefinition {
  id: string;
  name: string;

  /**
   * 技は複数属性を持つ場合がある。
   */
  attributes: Attribute[];

  category: SkillCategory;

  /**
   * 1つの技は複数のエフェクトを持てる。
   */
  effects: SkillEffect[];
}

export interface SkillEffect {
  target: TargetSelector;
  actions: EffectAction[];

  /**
   * 石化中のユニットを対象選択・ランダム選択の候補に含めるか。
   *
   * 未指定時は false として扱う。
   */
  canTargetPetrified?: boolean;
}

export type TargetSelector =
  | { type: "single_enemy" }
  | { type: "single_ally"; includeSelf?: boolean }
  | { type: "all_enemies" }
  | { type: "all_allies"; includeSelf?: boolean }
  | { type: "follower_enemies" }
  | { type: "follower_allies"; includeSelf?: boolean }
  | { type: "all_units"; includeSelf?: boolean }
  | {
      type: "random_enemies";
      count: number;
      allowDuplicate: boolean;
    }
  | { type: "self" }
  | {
      type: "random_all_units";
      count: number;
      allowDuplicate: boolean;
      includeSelf?: boolean;
    }
  | {
      type: "random_allies";
      count: number;
      allowDuplicate: boolean;
      includeSelf?: boolean;
    }
  | { type: "none" };

export type EffectAction =
  | DamageAction
  | HealAction
  | ChangeReelAction
  | GaugeAction
  | ExtraActionAction
  | ReplaceSkillOnTargetAction
  | ReplaceUsedSkillAction
  | ApplyStatusEffectAction
  | RemoveStatusEffectAction
  | ReduceHpRateAction
  | RandomAction
  | ConditionalAction
  | SummonAction
  | InstantDeathAction
  | DoNothingAction;

export interface DamageAction {
  type: "damage";

  /**
   * 使用者の攻撃力に対する倍率。
   * 例: 1.0なら攻撃力等倍、1.5なら1.5倍。
   *
   * 文字列の場合は計算式として扱う。
   * 例: "1+max(actorSpeed-targetSpeed,0)*0.03"
   */
  multiplier: number | string;

  /**
   * 発生確率。
   * 1 = 100%
   * 0.5 = 50%
   */
  chance?: number;

  /**
   * ダメージのランダム振れ幅。
   * 0.05 = ±5%
   */
  variance?: number;

  /**
   * ドレイン回復倍率。
   * 未定義または0以下ならダメージのみ。
   * 0より大きい場合、アンデッド以外の対象への
   * 合計計算ダメージ × この倍率を回復する。
   * 例:
   * 1 = 与えたダメージと同じだけ回復
   * 0.5 = 与えたダメージの半分回復
   */
  drainMultiplier?: number;
}

export interface HealAction {
  type: "heal";
  amount: number;
  chance?: number;
  increaseMaxHp?: boolean;
}

export interface ChangeReelAction {
  type: "change_reel";

  /**
   * 0始まり。
   * 0 = 1番目のリール
   * 1 = 2番目のリール
   */
  amount: number;

  chance?: number;
}

export interface GaugeAction {
  type: "change_special_gauge";

  /**
   * 使用者基準で対象チームを指定する。
   */
  targetTeam: TargetTeam;

  amount: number;
  chance?: number;
}

export interface SummonUnitConditions {
  /**
   * 召喚候補に含める種族。
   * 未指定または空配列なら種族条件なし。
   */
  species?: Species[];

  /**
   * 召喚候補に含める最大技リール数。
   * 未指定なら技リール数条件なし。
   */
  rank?: number;

  /**
   * 召喚候補に含める性別。
   * 未指定または空配列なら性別条件なし。
   */
  genders?: Gender[];

  /**
   * 召喚候補に含める属性。
   * 未指定または空配列なら属性条件なし。
   */
  attributes?: Attribute[];
}

/**
 * 戦闘不能になっているチーム枠へ、
 * 指定したユニットを召喚する。
 *
 * この効果を技に設定するときは、
 * 原則としてSkillEffect.targetをnoneにする。
 */
export interface SummonAction extends SummonUnitConditions {
  type: "summon";

  /**
   * 使用者から見た召喚先チーム。
   */
  targetTeam: TargetTeam;

  /**
   * 召喚するユニットのID。
   *
   * 未指定の場合、手動戦闘では召喚ユニットを選択し、
   * オート戦闘ではチームの召喚枠から条件に合う
   * 最初のユニットを選ぶ。
   * 指定した場合、条件パラメータは使用しない。
   */
  unitId?: UnitId;

  /**
   * 召喚に成功した後、
   * 召喚ユニットを対象として順番に実行する効果。
   *
   * 未指定なら追加効果なし。
   */
  actions?: EffectAction[];

  /**
   * 召喚自体の発生確率。
   *
   * 未指定なら100%。
   */
  chance?: number;
}

export interface ExtraActionAction {
  type: "extra_action";

  /**
   * 発生確率。
   * 1 = 100%
   * 0.5 = 50%
   */
  chance?: number;
}

export interface DoNothingAction {
  type: "do_nothing";
}

export interface ReplaceSkillOnTargetAction {
  type: "replace_skill_on_target";

  /**
   * 対象ユニットが持つこの技IDを探す。
   */
  fromSkillId: SkillId;

  /**
   * 見つかった技をこの技IDに置換する。
   */
  toSkillId: SkillId;

  chance?: number;
}

export interface ReplaceUsedSkillAction {
  type: "replace_used_skill";

  /**
   * 今リールで選ばれて使われている1枠を、この技IDに置換する。
   */
  toSkillId: SkillId;

  chance?: number;
}

export interface ApplyStatusEffectAction {
  type: "apply_status_effect";
  statusEffectId: StatusEffectId;

  /**
   * 指定しない場合は状態異常側のdefaultDurationを使う。
   */
  duration?: number;

  /**
   * この付与によって生成される状態異常の分類。
   *
   * 指定しない場合はstatusEffectDefinitions側の
   * categoryを使う。
   */
  category?: StatusEffectCategory;

  /**
   * カウンター状態など、
   * 状態異常ごとの追加パラメータ。
   */
  params?: StatusEffectParams;

  chance?: number;
}

export interface RemoveStatusEffectAction {
  type: "remove_status_effect";

  /**
   * 解除対象にする状態異常ID。
   * 未指定または空配列なら、この条件は無視する。
   */
  statusEffectIds?: StatusEffectId[];

  /**
   * 解除対象にする状態異常分類。
   * 未指定または空配列なら、この条件は無視する。
   */
  categories?: StatusEffectCategory[];

  /**
   * 解除対象にする付与元技ID。
   * 未指定または空配列なら、この条件は無視する。
   */
  sourceSkillIds?: SkillId[];

  chance?: number;
}

export interface RandomAction {
  type: "random_action";

  /**
   * この中から1つの実行効果をランダムで選ぶ。
   *
   * 対象が複数いる場合は、対象ごとに個別抽選する。
   */
  actions: EffectAction[];

  /**
   * random_action自体の発生確率。
   *
   * 候補を選ぶ前に1回だけ判定する。
   * 失敗した場合、すべての対象に対して
   * 候補内の実行効果はどれも使われない。
   */
  chance?: number;
}

/**
 * 分岐効果で対象を判定する条件。
 *
 * 同じ配列内:
 *   いずれか1つに一致すれば条件を満たす。
 *
 * 異なる条件種類:
 *   指定された条件種類をすべて満たす必要がある。
 *
 * 未指定または空配列:
 *   その条件種類は判定しない。
 */
export interface ConditionalActionConditions {
  /**
   * 対象の性別。
   *
   * 例:
   * ["male", "female"]
   *
   * maleまたはfemaleなら一致。
   */
  genders?: Gender[];

  /**
   * 対象の属性。
   *
   * 例:
   * ["fire", "heat"]
   *
   * fireまたはheatなら一致。
   */
  attributes?: Attribute[];

  /**
   * 対象の種族。
   *
   * 例:
   * ["dragon", "undead"]
   *
   * dragonまたはundeadなら一致。
   */
  species?: Species[];

  /**
   * 対象が現在持っている状態異常。
   *
   * 複数指定した場合は、そのうちいずれか1つを
   * 持っていれば一致する。
   */
  statusEffectIds?: StatusEffectId[];
}

/**
 * 条件に応じて異なる実行効果を適用する。
 *
 * 対象が複数いる場合は、対象ごとに個別判定する。
 */
export interface ConditionalAction {
  type: "conditional_action";

  conditions: ConditionalActionConditions;

  /**
   * 条件を満たした対象に実行する効果。
   */
  matchedActions: EffectAction[];

  /**
   * 条件を満たさなかった対象に実行する効果。
   *
   * 不一致時に何もしない場合は空配列を指定する。
   */
  unmatchedActions: EffectAction[];

  /**
   * conditional_action自体の発生確率。
   *
   * この判定は、対象ごとの条件判定より前に
   * 1回だけ行われる。
   *
   * 未指定なら100%。
   */
  chance?: number;
}

/**
 * 対象のHPを、現在HPまたは最大HPの割合で直接減少させる。
 *
 * この効果はダメージとして扱わない。
 */
export interface ReduceHpRateAction {
  type: "reduce_hp_rate";

  /**
   * 減少させる割合。
   *
   * 例:
   * 0.1 = 10%
   * 0.5 = 50%
   * 1   = 100%
   * 1.5 = 150%
   *
   * 1を超える値も指定可能。
   * 負数は実行時に0として扱う。
   */
  rate: number;

  /**
   * trueまたは未指定:
   *   効果適用時点の現在HPを基準にする。
   *
   * false:
   *   最大HPを基準にする。
   *
   * 未指定時はtrue。
   */
  basedOnCurrentHp?: boolean;

  /**
   * 効果の発生確率。
   *
   * 1 = 100%
   * 0.5 = 50%
   *
   * 未指定時は100%。
   */
  chance?: number;
}

/**
 * 対象のHPを直接0にする即死効果。
 *
 * この効果はダメージとして扱わない。
 *
 * アンデッド、または即死無効を持つ対象には無効。
 */
export interface InstantDeathAction {
  type: "instant_death";

  /**
   * 対象ごとの成功確率。
   *
   * 1 = 100%
   * 0.5 = 50%
   *
   * 未指定時は100%。
   */
  chance?: number;
}

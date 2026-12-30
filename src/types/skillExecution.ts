import type { TeamSide } from "./common";

/**
 * 技がどの経路から発動したか。
 */
export type SkillExecutionSource =
  | "reel"
  | "special"
  | "counter"
  | "charged_attack"
  | "other";

/**
 * 技実行中に適用する対象選択ルール。
 *
 * normal:
 *   技データに書かれた対象選択をそのまま使用する。
 *
 * reverse_team:
 *   敵と味方を反転した対象選択を使用する。
 *
 * randomize_single:
 *   単体対象の技に対して、ランダムに1体を選択する。
 *
 * brainwash:
 *   敵味方を反転し、単体対象は反転後の相手を手動選択する。
 */
export type TargetingMode =
  | "normal"
  | "reverse_team"
  | "randomize_single"
  | "brainwash";

/**
 * 1回の技実行中に維持する情報。
 *
 * 対象選択待ちで処理が中断された場合も、
 * 同じオブジェクトを引き継ぐ。
 */
export interface SkillExecutionInfo {
  /**
   * この技がどの経路から発動したか。
   */
  source: SkillExecutionSource;

  /**
   * この技全体に適用する対象選択モード。
   *
   * 技実行開始時に、使用者の状態異常などから確定する。
   */
  targetingMode: TargetingMode;

  /**
   * 最初のエフェクトで対象が存在しなかった場合の
   * 特殊な救済判定を処理済みか。
   *
   * 1回の技実行につき、救済抽選を1回だけにするために使う。
   */
  targetFallbackResolved: boolean;

  /**
   * 救済抽選に成功し、この技の全エフェクトを
   * 元の対象選択で実行すると決定したか。
   */
  useOriginalTargetingForWholeSkill: boolean;

  /**
   * この技内で、damageの対象になったユニット。
   *
   * カウンターのrequireDamage判定に使う。
   */
  damageTargetInstanceIds: Set<string>;

  /**
   * カウンター所持者ごとの、この技でのカウンター成功率抽選結果。
   *
   * 無効化とカウンター発動で同じ結果を使い、
   * 1回の技につき所持者ごとに1回だけ抽選する。
   */
  counterSuccessResults: Map<string, boolean>;

  /**
   * 技開始時点でホワイトミストを持つユニットごとの、
   * この技での回避抽選結果。
   */
  whiteMistSuccessResults: Map<string, boolean>;

  /**
   * この技でホワイトミストにより効果を無効化したユニット。
   *
   * 一度登録されたユニットは、この技の後続効果でも対象から除外する。
   */
  whiteMistNullifiedUnitInstanceIds: Set<string>;

  damageResolution: DamageResolutionState;
}

export interface DamageResolutionState {
  /**
   * この処理解決単位が開始した時点で生存していたユニット。
   *
   * この集合に含まれるユニットは、
   * 処理途中でHP0になっても、すでに確定済みの
   * 残りヒットを受けられる。
   */
  initiallyAliveUnitInstanceIds: Set<string>;

  /**
   * この処理解決単位が開始した時点の、
   * チームごとの生存ユニット数。
   *
   * 技中に召喚や死亡が発生しても更新しない。
   */
  initiallyAliveUnitCounts: Record<TeamSide, number>;

  /**
   * HPが0になり、処理終了時に死亡確定するユニット。
   */
  pendingDefeatUnitInstanceIds: Set<string>;

  /**
   * 死亡確定時に撃破時ゲージを付与できるユニット。
   *
   * 技由来の効果によってHP0になった場合だけ登録する。
   */
  defeatGaugeEligibleUnitInstanceIds: Set<string>;

  /**
   * そのユニットについて撃破時ゲージを
   * すでに付与したか。
   */
  defeatGaugeAwardedUnitInstanceIds: Set<string>;
}

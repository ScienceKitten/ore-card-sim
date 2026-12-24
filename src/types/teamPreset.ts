import type { ItemId, Position, UnitId } from "./common";

export interface TeamPresetMember {
  unitId: UnitId;
  itemId?: ItemId;
}

export type TeamPresetMembers = Record<Position, TeamPresetMember>;

export interface TeamPreset {
  id: string;
  name?: string;
  members: TeamPresetMembers;
}

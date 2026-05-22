export type StatBlock = {
  hp: number;
  atk: number;
  def: number;
  spAtk: number;
  spDef: number;
  spe: number;
};

export type PokemonSprites = {
  frontAnimated: string;
  backAnimated: string;
  frontShinyAnimated?: string;
  backShinyAnimated?: string;
  frontStatic: string;
  backStatic: string;
  icon: string;
};

export type MegaEvolutionData = {
  name: string;          // e.g. "charizard-mega-x"
  displayName: string;   // e.g. "Mega Charizard X"
  types: string[];       // may differ from base
  baseStats: StatBlock;
  sprites: {
    front: string;
    back: string;
    frontShiny?: string;
    backShiny?: string;
  };
};

export type PokemonDoc = {
  pokedexId: number;
  name: string;
  displayName: string;
  types: string[];
  baseStats: StatBlock;
  sprites: PokemonSprites;
  moveIds: number[];
  height: number;
  weight: number;
  genus?: string;
  cry?: string;              // OGG cry URL from PokéAPI cries CDN
  megaEvolution?: MegaEvolutionData;  // primary mega form (if any)
};

export type DamageClass = "physical" | "special" | "status";

export type MoveEffect =
  | { kind: "none" }
  | { kind: "status"; chance: number; statusType: StatusType }
  | { kind: "stat"; chance: number; stat: keyof StatBlock; stages: number; target: "self" | "opponent" }
  | { kind: "drain"; ratio: number }
  | { kind: "recoil"; ratio: number };

export type StatusType = "poison" | "burn" | "paralysis" | "sleep" | "freeze" | "confusion";

export type MoveDoc = {
  moveId: number;
  name: string;
  displayName: string;
  type: string;
  power: number;
  accuracy: number;
  pp: number;
  priority: number;
  damageClass: DamageClass;
  effect: MoveEffect;
};

export type TypeDoc = {
  name: string;
  doubleDamageTo: string[];
  halfDamageTo: string[];
  noDamageTo: string[];
};

export type RoomStatus = "waiting" | "ready_check" | "coin_flip" | "drafting" | "battling" | "finished";

export type TeamPokemon = {
  pokedexId: number;
  name: string;
  displayName: string;
  types: string[];
  level: number;
  ivs: StatBlock;
  baseStats: StatBlock;
  stats: StatBlock;
  maxHp: number;
  currentHp: number;
  sprites: PokemonSprites;
  moves: TeamMove[];
  status?: { type: StatusType; turnsLeft: number };
  fainted: boolean;
  // Cosmetic / premium
  shiny: boolean;
  cry?: string;              // OGG cry URL
  // Mega Evolution
  megaUnlocked: boolean;     // user has purchased mega for this pokemon
  megaEvolved: boolean;      // has mega evolved this battle
  megaData?: MegaEvolutionData;  // mega form data (populated if megaUnlocked)
};

export type TeamMove = {
  moveId: number;
  name: string;
  displayName: string;
  type: string;
  power: number;
  accuracy: number;
  priority: number;
  damageClass: DamageClass;
  ppMax: number;
  ppCurrent: number;
  effect: MoveEffect;
};

export type PlayerSlot = {
  id: string;
  name: string;
  ready: boolean;
  team: TeamPokemon[];
  activeIndex: number;
  connected: boolean;
  megaUsed: boolean;  // has triggered mega evolution this battle
};

export type RoomDoc = {
  code: string;
  status: RoomStatus;
  players: PlayerSlot[];
  createdAt: Date;
  draft?: DraftState;
  battle?: BattleState;
  winnerId?: string;
};

// ---------- Draft ----------

export type DraftPhase =
  | "ban1"   // 6 bans total (3 per player), alternating
  | "pick1"  // 6 picks total (3 per player), alternating
  | "ban2"   // 6 more bans
  | "pick2"  // 6 more picks → teams of 6
  | "complete";

export type DraftAction =
  | { kind: "ban"; playerId: string; pokedexId: number; auto: boolean; at: Date }
  | { kind: "pick"; playerId: string; pokedexId: number; shiny: boolean; mega: boolean; auto: boolean; at: Date };

export type DraftState = {
  firstPlayerId: string;          // winner of coin flip; picks first in every phase
  coinFlipResult: "red" | "master"; // for animation: red = pokeball, master = master ball
  phase: DraftPhase;
  currentPlayerId: string;        // whose turn right now
  turnDeadline: number;           // epoch ms when current turn auto-resolves
  turnDurationMs: number;         // 35000
  actions: DraftAction[];         // chronological log of all bans/picks
};

export type PendingAction =
  | { kind: "move"; playerId: string; moveIndex: number; mega?: boolean }
  | { kind: "switch"; playerId: string; teamIndex: number }
  | { kind: "run"; playerId: string };

export type BattleEvent =
  | { kind: "turn-start"; turn: number }
  | { kind: "use-move"; playerId: string; moveName: string }
  | { kind: "miss"; playerId: string }
  | { kind: "damage"; playerId: string; amount: number; hpAfter: number; effectiveness: number; critical: boolean }
  | { kind: "effectiveness"; effectiveness: number }
  | { kind: "status-applied"; playerId: string; status: StatusType }
  | { kind: "status-tick"; playerId: string; status: StatusType; amount: number; hpAfter: number }
  | { kind: "status-cleared"; playerId: string }
  | { kind: "switch"; playerId: string; teamIndex: number }
  | { kind: "faint"; playerId: string }
  | { kind: "mega-evolve"; playerId: string; pokemonName: string; megaName: string }
  | { kind: "message"; text: string };

export type BattleState = {
  turn: number;
  pendingActions: PendingAction[];
  log: string[];
  events: BattleEvent[];
  finished: boolean;
  winnerId?: string;
};

// ---------- User / Commerce ----------

export type UserDoc = {
  clerkUserId: string;   // unique index
  shinysOwned: number[]; // pokedexIds with shiny purchased
  megasOwned: number[];  // pokedexIds with mega purchased
  createdAt: Date;
};

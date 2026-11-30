// Coalesce 30 Hz Ticks between relevant observations.
// Input Commands use the previous observation. The observe Command runs the
// Storyline, Pack and Herd, then the World applies Facts including wake.
module encounter {
  type Pack = Away | Coming | Searching | Attack | Leaving
  type Charge = None | Mock | Real
  type TorchCommand = Keep | SwitchOn | SwitchOff
  type Signal = Wait | Due | Notice | Hide | Stand | Contact | Sense | Beam | Cool | Protect
  type Model = {
    place: int, pack: Pack, alarm: int, warnings: int, charge: Charge,
    health: int, down: bool, woke: bool, torch: bool, safeBite: bool,
    satInAttack: bool, arrived: bool, noteRead: bool, sitting: bool, finale: int, ended: bool
  }
  // From the middle shrine to the veranda. Only the forest stretches spawn a Pack.
  pure def min(a: int, b: int): int = if (a < b) a else b
  pure def max(a: int, b: int): int = if (a > b) a else b
  pure def safe(p: int): bool = Set(0, 3, 5).contains(p)
  pure def wild(p: int): bool = p == 1 or p == 4
  pure def nextPack(old: Pack, p: int, s: Signal): Pack = match old {
    | Away => if (wild(p) and s == Due) Coming else Away
    | Coming => if (safe(p) or s == Due) Leaving
        else if (s == Hide) Searching
        else if (s == Notice) Attack else Coming
    | Searching => if (safe(p) or s == Due) Leaving
        else if (s == Notice and not(safe(p))) Attack else Searching
    | Attack => if (safe(p) or s == Stand or s == Due) Leaving else Attack
    | Leaving => if (s == Due) Away else Leaving
  }

  // Alarm buckets: calm, below rumble, rumble, trumpet, charge threshold.
  pure def herd(m: Model, p: int, lit: bool, s: Signal): (int, int, Charge, bool) = {
    val inRange = p >= 1 and p <= 3
    val rise = p == 2 and (s == Sense or (lit and s == Beam))
    val defending = p == 2 and s == Protect
    val a = if (defending) 4 else if (rise) min(4, m.alarm + 1)
      else if (s == Cool) max(0, m.alarm - 1) else m.alarm
    val w = if (a == 0) 0 else if (a >= 3) 2 else if (a == 2) max(1, m.warnings) else m.warnings
    val c = if (m.charge == None and a == 4) (if (defending) Real else Mock) else m.charge
    val hit = c == Real and p == 2 and s == Contact
    if (not(inRange)) (min(a, m.alarm), 0, None, false)
    else if (hit or (c != None and (s == Due or (c == Mock and s == Contact))))
      (2, if (m.charge == None) w else m.warnings, None, hit)
    else (a, if (m.charge == None) w else m.warnings, c, false)
  }

  pure def tick(m: Model, move: int, torchCommand: TorchCommand, interact: bool, dog: Signal, cow: Signal, storyDue: bool): Model = {
    val lit = match torchCommand {
      | Keep => m.torch
      | SwitchOn => true
      | SwitchOff => false
    }
    val wakeAt = if (m.place >= 3) 3 else 0
    val p = min(5, max(0, m.place + move))
    val phase = if ((m.arrived or m.down) and m.pack == Away) Away else nextPack(m.pack, p, dog)
    val bitten = not(safe(p)) and m.pack == Attack and dog == Contact
    val hp = m.health - (if (bitten) 1 else 0)
    val (alarm, warnings, charge, trampled) = herd(m, p, lit, cow)
    val remaining = hp - (if (trampled) 5 else 0)
    val fell = remaining <= 0
    val healing = not(bitten or trampled) and cow == Cool and charge == None and (phase == Away or phase == Leaving)
    // Read-and-dismiss collapses the note's delay. Sitting starts the clock.
    val sit = m.sitting or (m.place == 5 and interact and m.noteRead)
    val index = if (sit and storyDue) min(4, m.finale + 1) else m.finale
    {
      place: if (m.down) wakeAt else p, pack: if (fell) Away else phase,
      health: if (fell) 7 else min(10, remaining + (if (healing) 1 else 0)),
      alarm: if (fell) 0 else alarm, warnings: if (fell) 0 else warnings,
      charge: if (fell) None else charge, down: fell, woke: m.down, torch: lit,
      safeBite: bitten and safe(p), arrived: m.arrived or p == 5, noteRead: m.noteRead or (m.place == 5 and interact),
      satInAttack: not(m.sitting) and sit and m.pack == Attack,
      sitting: sit, finale: index, ended: m.ended or (m.finale == 4 and storyDue)
    }
  }

  var m: Model
  pure val initial: Model = {
    place: 0, pack: Away, health: 10, alarm: 0, warnings: 0, charge: None,
    down: false, woke: false, torch: true, safeBite: false, satInAttack: false, arrived: false, noteRead: false,
    sitting: false, finale: 0, ended: false
  }
  action init = m' = initial
  action step = {
    nondet move = (-1).to(1).oneOf()
    nondet torchCommand = Set(Keep, SwitchOn, SwitchOff).oneOf()
    nondet interact = Bool.oneOf()
    nondet dog = Set(Wait, Due, Notice, Hide, Stand, Contact).oneOf()
    nondet cow = Set(Wait, Due, Sense, Beam, Contact, Cool, Protect).oneOf()
    nondet storyDue = Bool.oneOf()
    m' = tick(m, move, torchCommand, interact, dog, cow, storyDue)
  }

  val noBiteInSafety = not(m.safeBite)
  val finaleSafe = not(m.satInAttack)
  val wakeAtShrine = m.woke implies Set(0, 3).contains(m.place)
  val fallResetsDanger = m.down implies
    (m.health == 7 and m.pack == Away and m.charge == None and m.alarm == 0 and m.warnings == 0)
  val chargeWasWarned = m.charge != None implies m.warnings == 2
  val endAfterLines = m.ended implies (m.sitting and m.finale == 4)
  // A constructive path from *this* state, including while down. Each quiet
  // forward Tick is an allowed step and decreases a nonnegative distance.
  pure def distance(m: Model): int = if (m.down) 6 else 5 - m.place
  val canReachBungalow = m.place == 5 or
    distance(tick(m, 1, SwitchOff, false, Wait, Cool, true)) < distance(m)
  val safety = noBiteInSafety and finaleSafe and wakeAtShrine and fallResetsDanger and
    chargeWasWarned and endAfterLines and canReachBungalow

  // Time passes, and retreating animals eventually cross the distance threshold.
  // Hold position in safety and service each pending Pack deadline.
  action settledTick = m' = tick(m, 0, Keep, false, Due, Cool, true)
  // Start after a safe observation, including while a hunt is still active.
  action safeInit = {
    nondet phase = Set(Away, Coming, Searching, Attack, Leaving).oneOf()
    m' = { ...initial, pack: phase }
  }
  action chairInit = m' = { ...initial, place: 5, arrived: true, noteRead: true, sitting: true }
  action fallInit = {
    nondet p = 0.to(5).oneOf()
    m' = { ...initial, place: p, health: 7, down: true }
  }
  temporal ticking = weakFair(settledTick, m)
  temporal downLeadsToWake = ticking implies always(m.down implies eventually(m.woke))
  temporal safePackLeaves = ticking implies always((safe(m.place) and not(m.down)) implies eventually(m.pack == Away))
  temporal finaleCompletes = ticking implies always(m.sitting implies eventually(m.ended))
}

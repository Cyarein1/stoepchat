import { days } from "./hours";
import { numbersIn, phoneIn } from "./numbers";
import type { Topic } from "./topics";

export type Fact = {
  id: string;
  topic: Topic;
  name: string;
  value: string;
  source_id: string | null;
  source_label: string;
  status: "new" | "approved";
};

/** Facts the model says are about the same thing, and whether they agree. */
export type Match = { factIds: string[]; sameMeaning: boolean };

/** Each inner list holds facts that agree. Two or more lists contradict each other. */
export type Conflict = { topic: Topic; name: string; sides: Fact[][] };

/**
 * Finds contradictions, and facts that only repeat another one.
 *
 * The model finds which facts are about the same thing, since names differ
 * between sources. Whether they agree is decided here: the model can point out
 * a contradiction, but it can never hide different prices, times or numbers.
 */
export function compareFacts(facts: Fact[], matches: Match[]): { conflicts: Conflict[]; repeats: Fact[] } {
  const conflicts: Conflict[] = [];
  const repeats: Fact[] = [];

  for (const { group, sameMeaning } of groupFacts(facts, matches)) {
    const sides: Fact[][] = [];
    for (const fact of group) {
      const side = sides.find(([first]) => agree(first, fact, sameMeaning));
      if (side) side.push(fact);
      else sides.push([fact]);
    }
    if (sides.length > 1) {
      conflicts.push({ topic: group[0].topic, name: group[0].name, sides });
      continue;
    }
    // One fact stays: what the owner approved before, or else the fullest one.
    const [, ...rest] = group.toSorted(
      (a, b) => Number(b.status === "approved") - Number(a.status === "approved") || b.value.length - a.value.length,
    );
    repeats.push(...rest.filter((fact) => fact.status === "new"));
  }
  return { conflicts, repeats };
}

function agree(a: Fact, b: Fact, sameMeaning: boolean): boolean {
  if (plain(a.value) === plain(b.value)) return true;
  if (a.topic === "hours") return false; // Always written the same way, so different means different.

  const phones = [phoneIn(a.value), phoneIn(b.value)];
  if (phones[0] && phones[1]) return phones[0] === phones[1];

  const [first, second] = [numbersIn(a.value), numbersIn(b.value)];
  const isPart = (small: string[], large: string[]) => small.every((number) => large.includes(number));
  if (a.topic === "prices" || b.topic === "prices") {
    // "R650" and "R650 (hair not included)" agree: the fuller one is kept. "R650 per
    // hour" and "R650 per day" don't, unless the model says they mean the same.
    return first.length === second.length && isPart(first, second) &&
      (sameMeaning || isPart(words(a), words(b)) || isPart(words(b), words(a)));
  }
  // An address with a postal code still agrees with the same one without it.
  return sameMeaning && (isPart(first, second) || isPart(second, first));
}

/** Joins the model's matches with exact name matches, which need no model. */
function groupFacts(facts: Fact[], matches: Match[]) {
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  const byName = Map.groupBy(facts, ({ topic, name }) => `${topic}|${plain(name)}`);
  const used = new Set<string>();
  const groups: { group: Fact[]; sameMeaning: boolean }[] = [];

  const add = (candidates: Fact[], sameMeaning: boolean) => {
    const group = candidates.filter(({ id }) => !used.has(id));
    if (group.length < 2) return;
    for (const { id } of group) used.add(id);
    // Two facts the owner already approved are not up for discussion again.
    if (group.some(({ status }) => status === "new")) groups.push({ group, sameMeaning });
  };

  for (const day of days) add(byName.get(`hours|${plain(day)}`) ?? [], false);
  for (const { factIds, sameMeaning } of matches) {
    const named = [...new Set(factIds)].flatMap((id) => byId.get(id) ?? []).filter(({ topic }) => topic !== "hours");
    // Include facts with exactly the same name that the model left out.
    const alike = named.flatMap(({ topic, name }) => byName.get(`${topic}|${plain(name)}`) ?? []);
    for (const group of splitByThing([...new Set([...named, ...alike])])) add(group, sameMeaning);
  }
  for (const group of byName.values()) add(group, haveSameWords(group));
  return groups;
}

/**
 * The model sometimes pairs two rows of one price list, such as "up to 1.6
 * litres" and "1.7 to 2.5 litres". Choosing one would then delete a real price.
 */
function splitByThing(facts: Fact[]): Fact[][] {
  const groups: Fact[][] = [];
  for (const fact of facts) {
    const group = groups.find((others) => others.every((other) => canBeSameThing(fact, other)));
    if (group) group.push(fact);
    else groups.push([fact]);
  }
  return groups;
}

function canBeSameThing(a: Fact, b: Fact): boolean {
  if (plain(a.name) === plain(b.name)) return true;
  return a.source_id !== b.source_id && numbersIn(a.name).join() === numbersIn(b.name).join();
}

/** Without the model's opinion, only the same words or the same numbers agree. */
const haveSameWords = (group: Fact[]) =>
  group.every(({ value }) => numbersIn(value).length > 0 || plain(value) === plain(group[0].value));

const words = (fact: Fact) => plain(fact.value).split(" ");
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

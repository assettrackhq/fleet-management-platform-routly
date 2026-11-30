/**
 * The demo's people: the word lists and the without-replacement draw behind
 * `faker.person.fullName` (`seeded.ts`). The draw takes the generator's
 * `random` rather than owning one, so names and every other value share one
 * seeded stream, as they did before this lived apart.
 */

// Sized for a demo: enough that no two vehicles share a driver, no more.
export const MENS_NAMES = [
  'Piotr',
  'Tomasz',
  'Marcin',
  'Paweł',
  'Michał',
  'Krzysztof',
  'Andrzej',
  'Grzegorz',
  'Rafał',
  'Jakub',
] as const;

export const WOMENS_NAMES = [
  'Anna',
  'Katarzyna',
  'Magdalena',
  'Agnieszka',
  'Joanna',
  'Barbara',
  'Ewa',
  'Monika',
  'Alicja',
  'Zofia',
] as const;

/**
 * Polish surnames ending -ski, -cki or -dzki agree with the bearer, so a woman
 * called Zieliński is a mistake a Polish reader sees instantly — and the demo
 * fleet is what an App Store reviewer looks at. The rest do not decline.
 */
export const SURNAMES = [
  'Nowak',
  'Kowalski',
  'Wiśniewski',
  'Wójcik',
  'Kowalczyk',
  'Kamiński',
  'Lewandowski',
  'Zieliński',
  'Szymański',
  'Woźniak',
  'Dąbrowski',
  'Kozłowski',
  'Jankowski',
  'Mazur',
  'Kwiatkowski',
  'Krawczyk',
  'Piotrowski',
  'Grabowski',
  'Nowicki',
  'Pawłowski',
] as const;

const feminine = (surname: string) =>
  surname.replace(/ski$|cki$|dzki$/, (m) => `${m.slice(0, -1)}a`);

/** Every full name drawn since the last `seed`, so none is drawn twice. */
const takenNames = new Set<string>();

/** Called from `faker.seed`: a new seed may draw every name again. */
export function forgetDrawnNames() {
  takenNames.clear();
}

/**
 * Without replacement since the last `seed`: two drivers called Ewa
 * Kwiatkowska made the driver picker ambiguous. A taken name steps to the
 * next surname, then the next given name, without drawing again — so the
 * random stream, and every value drawn after it, stays where it was.
 */
export function drawFullName(random: () => number): string {
  const isWoman = random() < 0.5;
  const givens = isWoman ? WOMENS_NAMES : MENS_NAMES;
  const g = Math.floor(random() * givens.length);
  const s = Math.floor(random() * SURNAMES.length);
  const nameAt = (step: number) => {
    const given = givens[(g + Math.floor((s + step) / SURNAMES.length)) % givens.length];
    const surname = SURNAMES[(s + step) % SURNAMES.length];
    return `${given} ${isWoman ? feminine(surname) : surname}`;
  };
  const combos = givens.length * SURNAMES.length;
  // note: past 200 names of one gender the set starts over; the demo draws about 25.
  let step = 0;
  while (step < combos && takenNames.has(nameAt(step))) step++;
  if (step === combos) {
    takenNames.clear();
    step = 0;
  }
  const name = nameAt(step);
  takenNames.add(name);
  return name;
}

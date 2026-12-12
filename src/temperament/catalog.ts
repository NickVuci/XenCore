/**
 * Temperament catalog ported from Temperament Lab (NickVuci/TemperamentExplorer, dist/catalog.mjs).
 * Symbolic data only: basis, mapping rows and the commas each entry tempers out.
 * Every comma is verified to vanish under its mapping in test/temperament.catalog.phase8a.test.ts.
 * `core` marks the core set used in the Nick Vuci playground (decided 2026-11-05).
 */

export interface CatalogTemperament {
  key: string;
  name: string;
  basis: readonly bigint[];
  mapping: readonly (readonly bigint[])[];
  commas: readonly string[];
  source: string;
  core: boolean;
}

const n = (values: readonly number[]): bigint[] => values.map((value) => BigInt(value));

function entry(
  key: string,
  name: string,
  basis: readonly number[],
  rows: readonly (readonly number[])[],
  commas: readonly string[],
  source: string,
): CatalogTemperament {
  return { key, name, basis: n(basis), mapping: rows.map(n), commas: [...commas], source, core: CORE_KEYS.has(key) };
}

const CORE_KEYS: ReadonlySet<string> = new Set(['magic', 'magic7', 'mavila', 'meantone', 'miracle7', 'orwell', 'pajara7', 'porcupine', 'porcupine7', 'septimal', 'superpyth']);

export const TEMPERAMENT_CATALOG: readonly CatalogTemperament[] = [
  entry('meantone', "Meantone", [2, 3, 5], [[1, 1, 0], [0, 1, 4]], ["81/80"], 'https://en.xen.wiki/w/Meantone_family#Meantone'),
  entry('dreamtone', "Dreamtone", [2, 3, 5, 11, 13], [[1, 1, 0, 4, 10], [0, 1, 4, -1, -11]], ["33/32", "55/54", "975/968"], 'https://en.xen.wiki/w/Meantone_family#Dreamtone'),
  entry('septimal', "Septimal meantone", [2, 3, 5, 7], [[1, 1, 0, -3], [0, 1, 4, 10]], ["81/80", "126/125"], 'https://en.xen.wiki/w/Meantone_family#Septimal_meantone'),
  entry('porcupine', "Porcupine (5-limit)", [2, 3, 5], [[1, 2, 3], [0, -3, -5]], ["250/243"], 'https://en.xen.wiki/w/22edo#Porcupine_temperament'),
  entry('magic', "Magic (5-limit)", [2, 3, 5], [[1, 0, 2], [0, 5, 1]], ["3125/3072"], 'https://en.xen.wiki/w/5-limit#Magic'),
  entry('hanson', "Hanson (5-limit)", [2, 3, 5], [[1, 0, 1], [0, 6, 5]], ["15625/15552"], 'https://en.xen.wiki/w/5-limit#Kleismic'),
  entry('porcupine11', "Porcupine (11-limit)", [2, 3, 5, 7, 11], [[1, 2, 3, 2, 4], [0, -3, -5, 6, -4]], ["55/54", "64/63", "100/99"], 'https://en.xen.wiki/w/Porcupine_family#11-limit'),
  entry('porcupine7', "Porcupine (7-limit)", [2, 3, 5, 7], [[1, 2, 3, 2], [0, -3, -5, 6]], ["64/63", "250/243"], 'https://en.xen.wiki/w/Porcupine_family#Septimal_porcupine'),
  entry('porkypine', "Porkypine (2.3.5.11)", [2, 3, 5, 11], [[1, 2, 3, 4], [0, -3, -5, -4]], ["55/54", "100/99"], 'https://en.xen.wiki/w/Porcupine_family#2.3.5.11_subgroup_(porkypine)'),
  entry('porcupinefowl', "Porcupinefowl (13-limit)", [2, 3, 5, 7, 11, 13], [[1, 2, 3, 2, 4, 4], [0, -3, -5, 6, -4, -2]], ["40/39", "55/54", "64/63", "66/65"], 'https://en.xen.wiki/w/Porcupine_family#Porcupinefowl'),
  entry('porcupinefish', "Porcupinefish (13-limit)", [2, 3, 5, 7, 11, 13], [[1, 2, 3, 2, 4, 6], [0, -3, -5, 6, -4, -17]], ["55/54", "64/63", "91/90", "100/99"], 'https://en.xen.wiki/w/Porcupine_family#Porcupinefish'),
  entry('magic7', "Magic (7-limit)", [2, 3, 5, 7], [[1, 0, 2, -1], [0, 5, 1, 12]], ["225/224", "245/243"], 'https://en.xen.wiki/w/Magic_family#Septimal_magic'),
  entry('magic11', "Magic (11-limit)", [2, 3, 5, 7, 11], [[1, 0, 2, -1, 6], [0, 5, 1, 12, -8]], ["100/99", "225/224", "245/243"], 'https://en.xen.wiki/w/Magic_family#11-limit'),
  entry('miracle7', "Miracle (7-limit)", [2, 3, 5, 7], [[1, 1, 3, 3], [0, 6, -7, -2]], ["225/224", "1029/1024"], 'https://en.xen.wiki/w/Miracle'),
  entry('miracle11', "Miracle (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 3, 3, 2], [0, 6, -7, -2, 15]], ["225/224", "243/242", "385/384"], 'https://en.xen.wiki/w/Miracle'),
  entry('pajara7', "Pajara (7-limit)", [2, 3, 5, 7], [[2, 3, 5, 6], [0, 1, -2, -2]], ["50/49", "64/63"], 'https://en.xen.wiki/w/Pajara'),
  entry('pajara11', "Pajara (11-limit)", [2, 3, 5, 7, 11], [[2, 3, 5, 6, 8], [0, 1, -2, -2, -6]], ["50/49", "64/63", "99/98"], 'https://en.xen.wiki/w/Pajara'),
  entry('diaschismic', "Diaschismic (5-limit)", [2, 3, 5], [[2, 3, 5], [0, 1, -2]], ["2048/2025"], 'https://en.xen.wiki/w/Diaschismic_family#Diaschismic'),
  entry('schismic', "Schismic (5-limit)", [2, 3, 5], [[1, 1, 7], [0, 1, -8]], ["32805/32768"], 'https://en.xen.wiki/w/5-limit#Schismic'),
  entry('garibaldi', "Garibaldi (7-limit)", [2, 3, 5, 7], [[1, 1, 7, 11], [0, 1, -8, -14]], ["32805/32768", "225/224"], 'https://en.xen.wiki/w/5-limit#Schismic'),
  entry('meanpop', "Meanpop (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 0, -3, 11], [0, 1, 4, 10, -13]], ["81/80", "126/125", "385/384"], 'https://en.xen.wiki/w/Meantone_family#Meanpop'),
  entry('huygens', "Huygens (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 0, -3, -7], [0, 1, 4, 10, 18]], ["81/80", "99/98", "126/125"], 'https://en.xen.wiki/w/Meantone_family#Huygens'),
  entry('mohajira', "Mohajira (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 0, 6, 2], [0, 2, 8, -11, 5]], ["81/80", "121/120", "176/175"], 'https://en.xen.wiki/w/Mohajira'),
  entry('rastmic', "Rastmic (2.3.11)", [2, 3, 11], [[1, 1, 2], [0, 2, 5]], ["243/242"], 'https://en.xen.wiki/w/Rastmic_clan#Rastmic'),
  entry('mavila', "Mavila (5-limit)", [2, 3, 5], [[1, 1, 4], [0, 1, -3]], ["135/128"], 'https://en.xen.wiki/w/Mavila'),
  entry('superpyth', "Superpyth (7-limit)", [2, 3, 5, 7], [[1, 1, -3, 4], [0, 1, 9, -2]], ["64/63", "245/243"], 'https://en.xen.wiki/w/Superpyth'),
  entry('archy', "Archy (2.3.7)", [2, 3, 7], [[1, 1, 4], [0, 1, -2]], ["64/63"], 'https://en.xen.wiki/w/Archytas_clan#Archy'),
  entry('augmented', "Augmented (5-limit)", [2, 3, 5], [[3, 4, 7], [0, 1, 0]], ["128/125"], 'https://en.xen.wiki/w/Augmented_family#Augmented'),
  entry('augene', "Augene (7-limit)", [2, 3, 5, 7], [[3, 4, 7, 10], [0, 1, 0, -2]], ["64/63", "126/125"], 'https://en.xen.wiki/w/Augene'),
  entry('diminished', "Diminished (5-limit)", [2, 3, 5], [[4, 6, 9], [0, 1, 1]], ["648/625"], 'https://en.xen.wiki/w/Diminished_family'),
  entry('diminished7', "Diminished (7-limit)", [2, 3, 5, 7], [[4, 6, 9, 11], [0, 1, 1, 1]], ["36/35", "50/49"], 'https://en.xen.wiki/w/Diminished_family#Septimal_diminished'),
  entry('blackwood', "Blackwood (5-limit)", [2, 3, 5], [[5, 8, 11], [0, 0, 1]], ["256/243"], 'https://en.xen.wiki/w/Blackwood'),
  entry('injera', "Injera (7-limit)", [2, 3, 5, 7], [[2, 3, 4, 5], [0, 1, 4, 4]], ["50/49", "81/80"], 'https://en.xen.wiki/w/Injera'),
  entry('hedgehog', "Hedgehog (7-limit)", [2, 3, 5, 7], [[2, 1, 1, 2], [0, 3, 5, 5]], ["50/49", "245/243"], 'https://en.xen.wiki/w/Hedgehog'),
  entry('catakleismic', "Catakleismic (7-limit)", [2, 3, 5, 7], [[1, 0, 1, -3], [0, 6, 5, 22]], ["225/224", "4375/4374"], 'https://en.xen.wiki/w/Kleismic_family#Catakleismic'),
  entry('orwell', "Orwell (7-limit)", [2, 3, 5, 7], [[1, 0, 3, 1], [0, 7, -3, 8]], ["225/224", "1728/1715"], 'https://en.xen.wiki/w/Orwell'),
  entry('orwell11', "Orwell (11-limit)", [2, 3, 5, 7, 11], [[1, 0, 3, 1, 3], [0, 7, -3, 8, 2]], ["99/98", "121/120", "176/175"], 'https://en.xen.wiki/w/Orwell'),
  entry('sensi', "Sensi (7-limit)", [2, 3, 5, 7], [[1, -1, -1, -2], [0, 7, 9, 13]], ["126/125", "245/243"], 'https://en.xen.wiki/w/Sensipent_family#Sensi'),
  entry('negri', "Negri (7-limit)", [2, 3, 5, 7], [[1, 2, 2, 3], [0, -4, 3, -2]], ["49/48", "225/224"], 'https://en.xen.wiki/w/Negri'),
  entry('semaphore', "Semaphore (2.3.7)", [2, 3, 7], [[1, 2, 3], [0, -2, -1]], ["49/48"], 'https://en.xen.wiki/w/Semaphore'),
  entry('slendric', "Slendric (2.3.7)", [2, 3, 7], [[1, 1, 3], [0, 3, -1]], ["1029/1024"], 'https://en.xen.wiki/w/Slendric'),
  entry('valentine', "Valentine (7-limit)", [2, 3, 5, 7], [[1, 1, 2, 3], [0, 9, 5, -3]], ["126/125", "1029/1024"], 'https://en.xen.wiki/w/Valentine'),
  entry('myna', "Myna (7-limit)", [2, 3, 5, 7], [[1, -1, 0, 1], [0, 10, 9, 7]], ["126/125", "1728/1715"], 'https://en.xen.wiki/w/Myna'),
  entry('wurschmidt', "Würschmidt (5-limit)", [2, 3, 5], [[1, -1, 2], [0, 8, 1]], ["393216/390625"], 'https://en.xen.wiki/w/Würschmidt_family'),
  entry('hemiwurschmidt', "Hemiwürschmidt (7-limit)", [2, 3, 5, 7], [[1, -1, 2, 2], [0, 16, 2, 5]], ["2401/2400", "3136/3125"], 'https://en.xen.wiki/w/Würschmidt_family#Hemiwürschmidt'),
  entry('ennealimmal', "Ennealimmal (7-limit)", [2, 3, 5, 7], [[9, 13, 19, 24], [0, 2, 3, 2]], ["2401/2400", "4375/4374"], 'https://en.xen.wiki/w/Ennealimmal'),
  entry('compton', "Compton (7-limit)", [2, 3, 5, 7], [[12, 19, 27, 32], [0, 0, 1, 2]], ["225/224", "250047/250000"], 'https://en.xen.wiki/w/Compton_family'),
];

export function findCatalogTemperament(key: string): CatalogTemperament | undefined {
  return TEMPERAMENT_CATALOG.find((temperament) => temperament.key === key);
}

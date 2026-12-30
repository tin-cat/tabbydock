/** The garden of the example: it lives in this program's memory, and is new each time it starts */

export const HOUSES = [
	{ slug: 'palm-house', name: 'Palm House', kind: 'Warm and humid', warmth: 24, damp: 78, light: 42 },
	{ slug: 'fern-gully', name: 'Fern Gully', kind: 'Cool shade', warmth: 16, damp: 88, light: 14 },
	{ slug: 'desert-house', name: 'Desert House', kind: 'Dry and bright', warmth: 29, damp: 24, light: 81 },
	{ slug: 'orchid-room', name: 'Orchid Room', kind: 'Mist and filtered sun', warmth: 22, damp: 82, light: 30 },
	{ slug: 'alpine-terrace', name: 'Alpine Terrace', kind: 'Open air, sharp drainage', warmth: 9, damp: 55, light: 64 },
	{ slug: 'water-garden', name: 'Water Garden', kind: 'Ponds and margins', warmth: 18, damp: 70, light: 58 },
];

/** [form] and [hue] are for its drawing; [every], the days between waterings; [last], how many days ago it had one */
export const PLANTS = [
	['Soft tree fern', 'Dicksonia antarctica', 'fern-gully', 'fern', 128, 'South-eastern Australia', 2, 2, 'Keep the trunk damp as well as the roots. In a dry week, mist the crown at dawn.'],
	['Maidenhair fern', 'Adiantum capillus-veneris', 'fern-gully', 'maidenhair', 106, 'Warm and temperate regions worldwide', 1, 1, 'Never lets you forget a missed watering. Cut brown fronds to the base and it starts again.'],
	["Bird's-nest fern", 'Asplenium nidus', 'fern-gully', 'strap', 96, 'Tropical Asia to the Pacific', 4, 1, 'Water around the nest and not into it. Wipe the fronds with a soft cloth.'],
	['Swiss cheese plant', 'Monstera deliciosa', 'palm-house', 'broad', 142, 'Southern Mexico to Panama', 6, 2, 'Climbs to the light. New leaves open whole and pale, and split as they age.'],
	['Round-leaf calathea', 'Goeppertia orbifolia', 'palm-house', 'round', 152, 'Bolivia', 3, 3, 'Folds its leaves at night. Rainwater only: the tap marks the edges.'],
	['Kentia palm', 'Howea forsteriana', 'palm-house', 'palm', 134, 'Lord Howe Island', 7, 4, 'Slow and forgiving. Four new fronds is a good year.'],
	['Chinese fan palm', 'Livistona chinensis', 'palm-house', 'fan', 118, 'Southern Japan to southern China', 5, 1, 'Young fans are nearly round and hang as they lengthen. Mind the teeth on the stalks.'],
	['Saguaro', 'Carnegiea gigantea', 'desert-house', 'saguaro', 124, 'Sonoran Desert', 30, 12, 'Ours is sixty and has no arm yet. They come late, if at all.'],
	['Golden barrel', 'Kroenleinia grusonii', 'desert-house', 'barrel', 84, 'East-central Mexico', 21, 21, 'Turn a quarter each spring so that it stays round. Gloves.'],
	['Queen Victoria agave', 'Agave victoriae-reginae', 'desert-house', 'rosette', 148, 'North-eastern Mexico', 18, 6, 'White lines where the leaves pressed one another in the bud. Flowers once.'],
	['Spiral aloe', 'Aloe polyphylla', 'desert-house', 'spiral', 112, 'Lesotho', 10, 10, 'Spirals either way. Plant it tilted so that water runs out of the crown.'],
	['Moon orchid', 'Phalaenopsis amabilis', 'orchid-room', 'orchid', 325, 'Maritime Southeast Asia to northern Australia', 5, 5, 'Silver roots are thirsty, green ones are not. Leave the old spike: it may branch.'],
	['Blue vanda', 'Vanda coerulea', 'orchid-room', 'orchid', 246, 'Eastern Himalaya to southern China', 1, 0, 'Hung bare-rooted. A soak each morning, and dry by night.'],
	['Stemless gentian', 'Gentiana acaulis', 'alpine-terrace', 'gentian', 226, 'Mountains of central and southern Europe', 4, 1, 'Flowers bigger than the plant, when it chooses to. Do not move it once it does.'],
	['Edelweiss', 'Leontopodium nivale', 'alpine-terrace', 'edelweiss', 70, 'Mountains of Europe', 6, 6, 'Lean soil keeps it white and woolly. Fed, it goes tall and green.'],
	['Sacred lotus', 'Nelumbo nucifera', 'water-garden', 'lotus', 338, 'Tropical and warm Asia to Australia', 14, 3, 'Water beads and rolls off the leaves. Each flower opens on three mornings.'],
	['Yellow flag', 'Iris pseudacorus', 'water-garden', 'iris', 50, 'Europe, western Asia, north-west Africa', 14, 5, 'Strong enough to fill the pond. Divide it before it does.'],
	['Papyrus', 'Cyperus papyrus', 'water-garden', 'papyrus', 98, 'Africa', 14, 2, 'Feet in the water, head in the sun. Bring the tubs in before the first frost.'],
].map(([name, latin, house, form, hue, origin, every, last, note], index) => ({
	slug: latin.toLowerCase().replace(/[^a-z]+/g, '-'), name, latin, house, form, hue, origin, every, last, note, bed: String.fromCharCode(65 + (index % 4)) + (1 + index % 7), seed: index + 3,
}));

export const JOURNAL = [
	{ plant: 'aloe-polyphylla', day: 'Yesterday', text: 'Third row of leaves is turning left, like the parent plant.' },
	{ plant: 'phalaenopsis-amabilis', day: 'Monday', text: 'Nine buds on the longer spike. The lowest should open this week.' },
	{ plant: 'dicksonia-antarctica', day: 'Sunday', text: 'Two new crosiers. Moved the sprinkler head so that it reaches the crown.' },
	{ plant: 'cyperus-papyrus', day: 'Last week', text: 'Cut the bent stems below the water line. Kept six for the paper workshop.' },
];

export const CHORES = [
	{ id: 'vents', text: 'Open the roof vents in the Palm House', house: 'palm-house', isDone: true },
	{ id: 'mist', text: 'Check the mist line, second bench', house: 'orchid-room', isDone: false },
	{ id: 'pond', text: 'Skim the lower pond', house: 'water-garden', isDone: false },
	{ id: 'labels', text: 'Reprint the faded labels in bed C', house: 'desert-house', isDone: false },
	{ id: 'path', text: 'Sweep the moss off the gully steps', house: 'fern-gully', isDone: false },
	{ id: 'fleece', text: 'Fleece over the gentians before dusk', house: 'alpine-terrace', isDone: false },
];

export const plantBySlug = slug => PLANTS.find(plant => plant.slug === slug);
export const houseBySlug = slug => HOUSES.find(house => house.slug === slug);
export const isThirsty = plant => plant.last >= plant.every;
export const whenWatered = days => days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days + ' days ago';

/** The readings of a house at a moment: they wander about what is usual for it, the same for everyone who asks */
export function readingAt(house, time) {
	const hours = time / 3_600_000;
	const drift = (speed, shift) => Math.sin(hours * speed + shift) * 0.6 + Math.sin(hours * speed * 2.7 + shift * 3) * 0.3 + Math.sin(hours * speed * 41 + shift * 7) * 0.1;
	const shift = HOUSES.indexOf(house) * 1.7;
	const day = Math.max(0, Math.sin(((hours % 24) - 6) / 12 * Math.PI));
	return {
		time,
		warmth: +(house.warmth + day * 3 + drift(1.1, shift) * 1.6).toFixed(1),
		damp: +Math.min(98, house.damp - day * 6 + drift(0.9, shift + 2) * 5).toFixed(1),
		light: +Math.max(0, house.light * (0.35 + day * 0.9) + drift(2.3, shift + 4) * 5).toFixed(1),
	};
}

/** What the forms change, as text: for where the program does not stay in memory, to keep it and to take it up again */
export const kept = () => JSON.stringify({ plants: PLANTS, journal: JOURNAL, chores: CHORES });
export function restore(text) {
	const { plants, journal, chores } = JSON.parse(text);
	PLANTS.splice(0, Infinity, ...plants);
	JOURNAL.splice(0, Infinity, ...journal);
	CHORES.splice(0, Infinity, ...chores);
}

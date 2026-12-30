/** The drawings of the plants: SVG made from a plant's form and colour, the same each time for the same plant */

/** A generator of numbers between 0 and 1 that always starts the same way */
function numbers(seed) {
	let state = seed * 2654435761 >>> 0;
	return () => {
		state = Math.imul(state ^ state >>> 15, 2246822519) + 0x6d2b79f5 >>> 0;
		return ((state ^ state >>> 13) >>> 0) / 4294967296;
	};
}

const n = value => value.toFixed(1);
const at = (x, y, angle, length) => [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
const UP = -Math.PI / 2;

/** A pointed leaf from a point, [wide] at its middle, with its midrib */
function leaf(x, y, angle, length, wide, fill, rib = null, bend = 0) {
	const [tipX, tipY] = at(x, y, angle + bend, length);
	const side = sign => at(...at(x, y, angle, length * 0.42), angle + sign * Math.PI / 2, wide);
	const [[ax, ay], [bx, by]] = [side(-1), side(1)];
	const shape = `<path fill="${fill}" d="M${n(x)} ${n(y)}Q${n(ax)} ${n(ay)} ${n(tipX)} ${n(tipY)}Q${n(bx)} ${n(by)} ${n(x)} ${n(y)}Z"/>`;
	const [mx, my] = at(x, y, angle, length * 0.45);
	return shape + (rib ? `<path fill="none" stroke="${rib}" stroke-width="1" d="M${n(x)} ${n(y)}Q${n(mx)} ${n(my)} ${n(tipX)} ${n(tipY)}"/>` : '');
}

const stroke = (d, colour, width) => `<path fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" d="${d}"/>`;
const circle = (x, y, r, fill) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"/>`;

/** Points along a curve from the ground, that leans and then hangs */
function arch(x, y, angle, length, droop, steps) {
	const points = [[x, y, angle]];
	for (let step = 1; step <= steps; step++) {
		const [px, py, turn] = points.at(-1);
		const next = turn + droop * (Math.cos(turn) >= 0 ? 1 : -1) / steps * (0.4 + step / steps * 1.2);
		points.push([...at(px, py, next, length / steps), next]);
	}
	return points;
}
const line = points => 'M' + points.map(([x, y]) => n(x) + ' ' + n(y)).join('L');

/** The greens of a plant: from deep to pale */
const greens = hue => [
	`hsl(${hue} 34% 22%)`, `hsl(${hue} 36% 30%)`, `hsl(${hue} 36% 39%)`, `hsl(${hue} 38% 50%)`, `hsl(${hue} 44% 66%)`,
];

function feathered(x, y, angle, length, droop, size, colours, random) {
	const points = arch(x, y, angle, length, droop, 26);
	let out = '';
	points.slice(3).forEach(([px, py, turn], index) => {
		const reach = size * Math.sin(Math.PI * Math.min(1, (index + 3) / 25) ** 0.7) + 2;
		for (const side of [-1, 1])
			out += leaf(px, py, turn + side * 1.15, reach, reach * 0.16, colours[(index + (side > 0 ? 1 : 0)) % 2 + (random() > 0.8 ? 1 : 0)]);
	});
	return stroke(line(points), colours[0], 1.6) + out;
}

const FORMS = {
	fern(random, [deep, dark, mid, light]) {
		let out = `<path fill="hsl(24 22% 26%)" d="M112 236Q118 190 114 150L130 150Q127 190 134 236Z"/>`;
		for (let i = 0; i < 9; i++)
			out += stroke(`M${n(112 + random() * 5)} ${n(160 + i * 8)}l${n(14 + random() * 6)} ${n(3 + random() * 3)}`, 'hsl(24 20% 38%)', 1.2);
		for (const i of [0, 8, 1, 7, 2, 6, 3, 5, 4])
			out += feathered(122, 150, UP + (i - 4) * 0.34, 108 - Math.abs(i - 4) * 3, 1.5 - Math.abs(i - 4) * 0.12, 21, i % 2 ? [deep, dark, mid] : [dark, mid, light], random);
		return out;
	},
	maidenhair(random, [deep, , mid, light, pale]) {
		let out = '';
		for (let i = 0; i < 13; i++) {
			const points = arch(120 + (i - 6) * 1.5, 232, UP + (i - 6) * 0.15, 104 + random() * 30, 0.9, 16);
			out += stroke(line(points), 'hsl(18 40% 18%)', 1);
			points.slice(5).forEach(([x, y, turn], index) => {
				for (const side of [-1, 1]) {
					const [px, py] = at(x, y, turn + side * 1.2, 7 + random() * 7);
					out += stroke(`M${n(x)} ${n(y)}L${n(px)} ${n(py)}`, 'hsl(18 40% 18%)', 0.6)
						+ `<path fill="${[mid, light, pale, deep][Math.floor(random() * 3.3)]}" transform="translate(${n(px)} ${n(py)}) rotate(${n(turn * 57.3 + side * 60)})" d="M-2 0Q-1 -7 7 -6.5Q10 0 7 6.5Q-1 7 -2 0Z"/>`;
				}
				if (index % 4 === 0)
					out += circle(x, y, 1, 'hsl(18 40% 18%)');
			});
		}
		return out;
	},
	strap(random, colours) {
		let out = '';
		for (const i of [0, 10, 1, 9, 2, 8, 3, 7, 4, 6, 5])
			out += leaf(120 + (i - 5) * 2, 230, UP + (i - 5) * 0.23, 128 + random() * 44 - Math.abs(i - 5) * 4, 19, colours[1 + (i + (random() > 0.5 ? 1 : 0)) % 3], colours[0], (i - 5) * 0.035);
		return out;
	},
	broad(random, [deep, dark, mid, light, pale]) {
		let out = '';
		[[-0.95, 100], [0.95, 104], [-0.5, 138], [0.55, 134], [0.02, 158], [-1.25, 62], [1.25, 58]].forEach(([lean, reach], index) => {
			const points = arch(120, 234, UP + lean * 0.55, reach, 0.5, 12);
			const [x, y] = points.at(-1);
			const turn = UP + lean * 1.35 + (random() - 0.5) * 0.3;
			const size = 27 + random() * 7;
			const fill = [mid, dark, light, mid, dark, light, mid][index];
			let cuts = '';
			for (const side of [-1, 1])
				for (let cut = 0; cut < 4; cut++) {
					const from = -size * 0.55 + cut * size * 0.42;
					cuts += `<path d="M${n(from)} ${n(side * size * 0.36)}L${n(from + size * 0.24)} ${n(side * size * 1.2)}L${n(from + size * 0.4)} ${n(side * size * 1.2)}Z"/>`;
				}
			const id = `leaf-${index}-${Math.floor(random() * 1e6)}`;
			out += stroke(line(points), deep, 2.4) + `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn * 57.3)}) translate(${n(size * 0.75)} 0)">`
				+ `<mask id="${id}"><rect x="-90" y="-90" width="180" height="180" fill="#fff"/>${cuts}</mask>`
				+ `<path mask="url(#${id})" fill="${fill}" d="M${n(-size * 0.72)} 0C${n(-size * 1.15)} ${n(-size * 0.75)} ${n(-size * 0.3)} ${n(-size * 1.12)} ${n(size * 0.35)} ${n(-size * 0.85)}Q${n(size)} ${n(-size * 0.5)} ${n(size * 1.25)} 0Q${n(size)} ${n(size * 0.5)} ${n(size * 0.35)} ${n(size * 0.85)}C${n(-size * 0.3)} ${n(size * 1.12)} ${n(-size * 1.15)} ${n(size * 0.75)} ${n(-size * 0.72)} 0Z"/>`
				+ stroke(`M${n(-size * 0.72)} 0L${n(size * 1.1)} 0`, pale, 1.2) + '</g>';
		});
		return out;
	},
	round(random, [deep, dark, mid, light, pale]) {
		let out = '';
		[[-1, 84], [1, 88], [-0.62, 122], [0.66, 118], [0.05, 146], [-0.2, 86], [0.35, 74]].forEach(([lean, reach], index) => {
			const points = arch(120, 234, UP + lean * 0.6, reach, 0.35, 10);
			const [x, y] = points.at(-1);
			const size = 25 + random() * 8;
			let bands = '';
			for (let band = -3; band <= 3; band++)
				bands += stroke(`M${n(band * size * 0.26)} ${n(-size * 0.86 * Math.cos(band * 0.36))}Q${n(band * size * 0.26 - 5)} 0 ${n(band * size * 0.26)} ${n(size * 0.86 * Math.cos(band * 0.36))}`, pale, size * 0.085);
			out += stroke(line(points), deep, 2) + `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(lean * 48 - 90)})"><ellipse rx="${n(size * 1.06)}" ry="${n(size * 0.94)}" fill="${[mid, dark, dark, mid, light, dark, mid][index]}"/>`
				+ `<g opacity="0.62">${bands}</g>` + stroke(`M${n(-size)} 0L${n(size * 1.02)} 0`, deep, 1.4) + '</g>';
		});
		return out;
	},
	palm(random, [deep, dark, mid, light]) {
		let out = '';
		for (const lean of [-0.09, 0.07])
			out += stroke(`M${n(120 + lean * 40)} 236Q${n(120 + lean * 120)} 180 ${n(120 + lean * 260)} 128`, 'hsl(74 18% 40%)', 5);
		for (const [i, lean] of [-1.15, 1.2, -0.75, 0.8, -0.35, 0.42, 0.02].entries())
			out += feathered(120 + (i % 2 ? 14 : -14) * (i < 6 ? 1 : 0.2), 136, UP + lean, 118 - Math.abs(lean) * 16, 1.35, 34, i % 2 ? [deep, dark, mid] : [dark, mid, light], random);
		return out;
	},
	fan(random, [deep, dark, mid, light]) {
		let out = '';
		[[-1.05, 78], [1.05, 82], [-0.55, 112], [0.6, 108], [0.02, 134]].forEach(([lean, reach], index) => {
			const points = arch(120, 236, UP + lean * 0.75, reach, 0.3, 10);
			const [x, y, turn] = points.at(-1);
			out += stroke(line(points), deep, 2.2);
			for (let rib = -9; rib <= 9; rib++)
				out += leaf(x, y, turn + rib * 0.165, 52 - Math.abs(rib) * 1.3 + random() * 3, 5.2, [dark, mid, light][(rib + 9 + index) % 3], null, rib * 0.012);
			out += circle(x, y, 3, deep);
		});
		return out;
	},
	saguaro(random, [, dark, mid, light]) {
		const column = (x, y, width, height, colour) => {
			let ribs = '';
			for (let rib = 1; rib < 6; rib++)
				ribs += stroke(`M${n(x - width / 2 + rib * width / 6)} ${n(y - height + 7)}V${n(y - 3)}`, rib % 2 ? dark : light, 1.1);
			for (let spine = 0; spine < height / 9; spine++)
				for (const rib of [1, 3, 5])
					ribs += stroke(`M${n(x - width / 2 + rib * width / 6 - 2)} ${n(y - 7 - spine * 9)}l4 -2.4`, 'hsl(48 50% 80%)', 0.7);
			return `<rect x="${n(x - width / 2)}" y="${n(y - height)}" width="${width}" height="${height}" rx="${width / 2}" fill="${colour}"/>` + ribs;
		};
		const flower = (x, y) => [0, 1, 2, 3, 4].map(i => leaf(x, y, UP + (i - 2) * 0.5, 9, 3, 'hsl(48 60% 93%)')).join('') + circle(x, y - 1, 2.6, 'hsl(46 85% 60%)');
		return stroke('M84 172Q84 190 104 190', mid, 17) + column(84, 180, 17, 52, mid) + stroke('M158 146Q158 164 138 164', mid, 17) + column(158, 154, 17, 66, mid)
			+ column(121, 238, 32, 186, mid) + flower(121, 54) + flower(113, 57) + flower(158, 90);
	},
	barrel(random, [, dark, mid, light]) {
		let out = '';
		for (const [x, y, size] of [[164, 206, 27], [72, 212, 21], [116, 180, 53]]) {
			out += `<ellipse cx="${x}" cy="${y}" rx="${size}" ry="${n(size * 0.94)}" fill="${mid}"/>`;
			for (let rib = -4; rib <= 4; rib++) {
				const bow = Math.sin(rib / 4.6 * Math.PI / 2) * size;
				const reach = Math.sqrt(Math.max(0, size * size - bow * bow)) * 0.94;
				out += stroke(`M${n(x + bow * 0.2)} ${n(y - size * 0.88)}Q${n(x + bow * 1.32)} ${y} ${n(x + bow * 0.55)} ${n(y + reach * 0.9)}`, rib % 2 ? dark : light, size * 0.055);
				for (let spine = 0; spine < 6; spine++) {
					const down = (spine + 0.6) / 6.2 * 2 - 1;
					const wide = bow * Math.sqrt(1 - down * down * 0.86);
					for (const turn of [-0.5, 0.5, 1.6, -1.6])
						out += stroke(`M${n(x + wide)} ${n(y + down * size * 0.86)}l${n(Math.sin(turn) * size * 0.13)} ${n(-Math.cos(turn) * size * 0.13)}`, `hsl(${46 + random() * 8} 78% ${n(60 + random() * 14)}%)`, 0.9);
				}
			}
			out += `<ellipse cx="${x}" cy="${n(y - size * 0.86)}" rx="${n(size * 0.24)}" ry="${n(size * 0.09)}" fill="hsl(48 60% 78%)"/>`;
		}
		return out;
	},
	rosette(random, [deep, dark, mid, light, pale]) {
		let out = '';
		for (let ring = 0; ring < 4; ring++) {
			const count = 13 - ring * 2;
			for (let i = 0; i < count; i++) {
				const angle = i / count * Math.PI * 2 + ring * 0.31;
				const length = (90 - ring * 19) * (1 + (random() - 0.5) * 0.05);
				const squash = `translate(120 152) scale(1 0.86)`;
				out += `<g transform="${squash}">` + leaf(0, 0, angle, length, length * 0.24, [deep, dark, mid, light][ring]) + leaf(0, 0, angle, length * 0.97, length * 0.17, [dark, mid, light, mid][ring], pale) + circle(...at(0, 0, angle, length - 1), 1.7, 'hsl(20 40% 22%)') + '</g>';
			}
		}
		return out;
	},
	spiral(random, [deep, dark, mid, light, pale]) {
		let out = '';
		for (let ring = 10; ring >= 1; ring--)
			for (let arm = 0; arm < 5; arm++) {
				const angle = arm / 5 * Math.PI * 2 + ring * 0.34;
				const length = 14 + ring * 8.2;
				out += `<g transform="translate(120 150) scale(1 0.88)">` + leaf(0, 0, angle, length, length * 0.24, [mid, dark, light][(ring + arm) % 3], ring > 3 ? deep : null, 0.12) + circle(...at(0, 0, angle + 0.12, length - 1), 1.3, 'hsl(12 46% 34%)') + '</g>';
			}
		return out + circle(120, 150, 3, pale);
	},
	orchid(random, [deep, dark, mid], hue) {
		let out = '';
		for (const [lean, length] of [[-1.25, 84], [1.25, 88], [-0.95, 62], [1, 66]])
			out += leaf(120, 232, UP + lean, length, 15, lean < 0 ? dark : mid, deep, lean * 0.12);
		const bloom = (x, y, size) => {
			const petal = `hsl(${hue} 58% 86%)`, sepal = `hsl(${hue} 48% 78%)`, vein = `hsl(${hue} 56% 60%)`;
			let flower = '';
			for (const angle of [UP, UP + 2.2, UP - 2.2])
				flower += leaf(0, 0, angle, size, size * 0.42, sepal, vein);
			for (const side of [0, 180])
				flower += `<g transform="rotate(${side})"><path fill="${petal}" d="M0 0C${n(size * 0.2)} ${n(-size * 0.95)} ${n(size * 1.15)} ${n(-size * 0.8)} ${n(size * 1.08)} ${n(-size * 0.05)}C${n(size)} ${n(size * 0.45)} ${n(size * 0.3)} ${n(size * 0.35)} 0 0Z"/>${stroke(`M2 0Q${n(size * 0.5)} ${n(-size * 0.4)} ${n(size * 0.9)} ${n(-size * 0.25)}M2 0Q${n(size * 0.5)} ${n(-size * 0.1)} ${n(size * 0.9)} 0`, vein, 0.6)}</g>`;
			return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(random() * 24 - 12)})">${flower}<path fill="hsl(${hue + 12} 62% 46%)" d="M0 -2Q${n(size * 0.4)} ${n(size * 0.2)} 0 ${n(size * 0.55)}Q${n(-size * 0.4)} ${n(size * 0.2)} 0 -2Z"/>${circle(0, 0, size * 0.12, 'hsl(48 90% 70%)')}</g>`;
		};
		for (const [lean, length, count] of [[-0.12, 168, 6], [0.26, 150, 5]]) {
			const points = arch(120, 232, UP + lean, length, 1.35 * Math.sign(lean), 24);
			out += stroke(line(points), deep, 1.8);
			for (let i = 0; i < count; i++) {
				const [x, y] = points[24 - i * 2 - (i > 0 ? 1 : 0)];
				out += i === 0 ? circle(x, y, 3.4, mid) : bloom(x + (i % 2 ? 7 : -7), y + 5, 13 + i * 1.5);
			}
		}
		return out;
	},
	gentian(random, [deep, dark, mid, light], hue) {
		let out = '';
		for (let i = 0; i < 22; i++)
			out += leaf(120 + (i - 11) * 6, 232, UP + (i - 11) * 0.1, 30 + random() * 22, 7, [deep, dark, mid, light][i % 4]);
		for (const [x, y, size] of [[70, 176, 23], [172, 172, 24], [120, 146, 30], [96, 196, 18], [148, 200, 19]]) {
			out += `<path fill="hsl(${hue} 62% 36%)" d="M${n(x - size * 0.72)} ${n(y - size * 0.3)}Q${n(x - size * 0.42)} ${n(y + size)} ${n(x - 4)} ${n(y + size * 1.7)}H${n(x + 4)}Q${n(x + size * 0.42)} ${n(y + size)} ${n(x + size * 0.72)} ${n(y - size * 0.3)}Z"/>`;
			for (let petal = 0; petal < 5; petal++)
				out += `<g transform="translate(${n(x)} ${n(y - size * 0.3)}) scale(1 0.55)">` + leaf(0, 0, UP + petal * Math.PI * 0.4, size * 1.15, size * 0.6, `hsl(${hue} 72% ${50 + petal * 3}%)`) + '</g>';
			out += `<ellipse cx="${x}" cy="${n(y - size * 0.3)}" rx="${n(size * 0.42)}" ry="${n(size * 0.2)}" fill="hsl(${hue + 8} 66% 24%)"/>`;
			for (let dot = 0; dot < 7; dot++)
				out += circle(x + (random() - 0.5) * size * 0.6, y - size * 0.3 + (random() - 0.5) * size * 0.2, 0.9, 'hsl(80 40% 74%)');
		}
		return out;
	},
	edelweiss(random, [, dark, mid, , pale]) {
		let out = '';
		for (const [x, y, size, lean] of [[74, 128, 30, -0.3], [166, 120, 31, 0.3], [120, 88, 38, 0], [106, 170, 22, -0.1], [148, 178, 20, 0.15]]) {
			out += stroke(`M${n(120 + lean * 20)} 234Q${n(120 + lean * 60)} ${n((y + 234) / 2)} ${x} ${y}`, dark, 2.4);
			for (let i = 0; i < 4; i++)
				out += leaf(120 + lean * 30, 232 - i * 13, UP + (i % 2 ? 1 : -1) * (0.9 - i * 0.1), 34 - i * 3, 4, i % 2 ? mid : pale);
			for (const ring of [1, 0.72])
				for (let i = 0; i < 9; i++)
					out += leaf(x, y, i / 9 * Math.PI * 2 + ring * 3, size * ring * (i % 2 ? 1 : 0.84), size * 0.15, ring === 1 ? 'hsl(70 18% 82%)' : 'hsl(60 24% 94%)', 'hsl(70 14% 72%)');
			for (let i = 0; i < 6; i++)
				out += circle(...at(x, y, i / 5 * Math.PI * 2, i === 5 ? 0 : size * 0.15), size * 0.085, `hsl(48 62% ${n(56 + random() * 12)}%)`);
		}
		return out;
	},
	lotus(random, [deep, dark, mid, light, pale], hue) {
		let out = `<ellipse cx="120" cy="224" rx="104" ry="15" fill="hsl(196 40% 60%)" opacity="0.28"/>`;
		const pad = (x, y, size, fill) => {
			let veins = '';
			for (let i = 0; i < 12; i++)
				veins += stroke(`M${x} ${y}L${n(x + Math.cos(i / 6 * Math.PI) * size * 0.92)} ${n(y + Math.sin(i / 6 * Math.PI) * size * 0.3)}`, pale, 0.7);
			return `<ellipse cx="${x}" cy="${y}" rx="${size}" ry="${n(size * 0.34)}" fill="${fill}"/><g opacity="0.6">${veins}</g>`;
		};
		out += stroke('M68 226Q64 190 60 152', deep, 2.4) + stroke('M184 226Q188 200 184 176', deep, 2.4) + stroke('M122 228Q126 170 122 108', deep, 3);
		out += pad(60, 150, 42, mid) + pad(184, 174, 38, dark) + pad(128, 216, 46, light);
		const [x, y] = [122, 108];
		for (const [ring, count, length] of [[0, 9, 54], [1, 7, 48], [2, 5, 38]])
			for (let i = 0; i < count; i++)
				out += leaf(x, y, UP + (i - (count - 1) / 2) * (2.5 / count) * (1.15 - ring * 0.1), length + random() * 4, 11.5, `hsl(${hue} ${62 - ring * 4}% ${76 + ring * 6}%)`, `hsl(${hue} 60% 66%)`);
		return out + `<ellipse cx="${x}" cy="${y - 5}" rx="9" ry="4" fill="hsl(50 76% 62%)"/>`;
	},
	iris(random, [deep, dark, mid, light], hue) {
		let out = '';
		for (let i = 0; i < 11; i++)
			out += leaf(120 + (i - 5) * 6, 234, UP + (i - 5) * 0.075, 128 + random() * 46, 6.5, [deep, dark, mid, light][i % 4], null, (i - 5) * 0.02);
		for (const [x, y, size] of [[84, 104, 25], [158, 92, 26], [122, 62, 30]]) {
			out = stroke(`M${n(120 + (x - 120) * 0.3)} 234Q${n((x + 120) / 2)} 160 ${x} ${y}`, dark, 2.6) + out;
			for (const [angle, fill] of [[UP - 0.35, 72], [UP + 0.35, 68], [UP, 78]])
				out += leaf(x, y, angle, size * 0.92, size * 0.34, `hsl(${hue} 90% ${fill}%)`);
			for (const angle of [Math.PI - 0.25, 0.25, Math.PI / 2])
				out += leaf(x, y, angle, size * 1.12, size * 0.56, `hsl(${hue} 88% 60%)`, `hsl(${hue - 14} 70% 42%)`) + leaf(x, y, angle, size * 0.46, size * 0.16, `hsl(${hue - 18} 72% 40%)`);
		}
		return out;
	},
	papyrus(random, [deep, dark, mid, light]) {
		let out = `<ellipse cx="120" cy="228" rx="100" ry="12" fill="hsl(196 40% 60%)" opacity="0.28"/>`;
		for (const [x, y, size] of [[46, 128, 34], [194, 118, 36], [82, 84, 42], [160, 74, 42], [120, 50, 38], [128, 146, 30]]) {
			out += stroke(`M${n(120 + (x - 120) * 0.45)} 230Q${n((x + 120) / 2)} 160 ${x} ${y}`, dark, 2.4);
			for (let ray = 0; ray < 46; ray++) {
				const angle = UP + (ray - 22.5) * 0.115;
				const [endX, endY] = at(x, y, angle, size * (0.86 + random() * 0.2));
				out += stroke(`M${x} ${y}Q${n((x + endX) / 2)} ${n((y + endY) / 2 - 4)} ${n(endX)} ${n(endY + Math.abs(ray - 22.5) * 0.35)}`, [dark, mid, light, mid][ray % 4], 0.9);
			}
			out += circle(x, y, 2.4, deep);
		}
		return out;
	},
};

/** The drawing of a plant, on a clear ground */
export function drawing(plant, className = '') {
	const random = numbers(plant.seed);
	return `<svg class="drawing ${className}" viewBox="-14 -4 268 258" aria-hidden="true"><ellipse cx="120" cy="236" rx="66" ry="5" opacity="0.13"/>${FORMS[plant.form](random, greens(['orchid', 'gentian', 'lotus', 'iris'].includes(plant.form) ? 138 : plant.hue), plant.hue)}</svg>`;
}

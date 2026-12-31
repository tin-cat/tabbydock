/** The films of the archive: they live in this program's memory, and are as new each time it starts */

/** [stars] is the rating of whoever is looking, none at 0; [score], what the archive gives it, out of 100 */
export const FILMS = [
	['forbidden-planet', 'jpg', 'Forbidden Planet', 1956, 'Fred M. Wilcox', 98, 'Walter Pidgeon, Anne Francis, Leslie Nielsen', 'A rescue ship lands on Altair IV and finds two survivors, a robot, and the machines of a people who vanished in a single night.', 86, 4, false],
	['2001', 'png', '2001: A Space Odyssey', 1968, 'Stanley Kubrick', 149, 'Keir Dullea, Gary Lockwood, Douglas Rain', 'A black slab on the Moon points to Jupiter. The ship sent after it is run by a computer that has never made a mistake.', 98, 5, false],
	['planet-of-the-apes', 'jpg', 'Planet of the Apes', 1968, 'Franklin J. Schaffner', 112, 'Charlton Heston, Roddy McDowall, Kim Hunter', 'An astronaut comes down on a world where apes talk and rule, and people are hunted.', 88, 0, false],
	['colossus', 'jpg', 'Colossus: The Forbin Project', 1970, 'Joseph Sargent', 100, 'Eric Braeden, Susan Clark, Gordon Pinsent', 'The computer given charge of the missiles finds that there is another like it on the other side, and asks to talk to it.', 84, 4, true],
	['solaris', 'jpg', 'Solaris', 1972, 'Andrei Tarkovsky', 167, 'Donatas Banionis, Natalya Bondarchuk, Jüri Järvet', 'On a station above an ocean that thinks, a psychologist is visited by his wife, who died years ago.', 93, 0, true],
	['close-encounters', 'jpg', 'Close Encounters of the Third Kind', 1977, 'Steven Spielberg', 137, 'Richard Dreyfuss, François Truffaut, Teri Garr', 'A lineman sees lights over Indiana and cannot stop shaping a mountain out of whatever is at hand.', 94, 5, false],
	['alien', 'jpg', 'Alien', 1979, 'Ridley Scott', 117, 'Sigourney Weaver, Tom Skerritt, John Hurt', 'The crew of a towing ship answers a signal from a dead moon and brings something back on board.', 96, 4, false],
	['stalker', 'jpg', 'Stalker', 1979, 'Andrei Tarkovsky', 162, 'Alexander Kaidanovsky, Anatoly Solonitsyn, Nikolai Grinko', 'A guide leads a writer and a professor into the Zone, to a room said to grant what one most wants.', 92, 0, true],
	['blade-runner', 'png', 'Blade Runner', 1982, 'Ridley Scott', 117, 'Harrison Ford, Rutger Hauer, Sean Young', 'Los Angeles, 2019. A tired policeman is sent to retire four replicants who came back to ask for more life.', 97, 5, false],
	['the-thing', 'png', 'The Thing', 1982, 'John Carpenter', 109, 'Kurt Russell, Keith David, Wilford Brimley', 'Something dug out of the Antarctic ice can pass for any of the twelve men at the station.', 91, 0, false],
	['brainstorm', 'jpg', 'Brainstorm', 1983, 'Douglas Trumbull', 106, 'Christopher Walken, Natalie Wood, Louise Fletcher', 'A machine records what a person feels and plays it back to another. One of the tapes was made by someone dying.', 74, 3, true],
	['terminator-2', 'png', 'Terminator 2: Judgment Day', 1991, 'James Cameron', 137, 'Arnold Schwarzenegger, Linda Hamilton, Edward Furlong', 'Two machines arrive from the future for the same boy: one to kill him, the other to keep him alive.', 94, 0, false],
	['gattaca', 'jpg', 'Gattaca', 1997, 'Andrew Niccol', 106, 'Ethan Hawke, Uma Thurman, Jude Law', 'Born the old way in a world that reads your genes at the door, a man borrows the identity of another to reach Titan.', 87, 4, false],
	['contact', 'jpg', 'Contact', 1997, 'Robert Zemeckis', 150, 'Jodie Foster, Matthew McConaughey, John Hurt', 'A radio astronomer hears a signal from Vega. Inside it are the plans of a machine for one passenger.', 85, 0, true],
	['the-matrix', 'png', 'The Matrix', 1999, 'Lana and Lilly Wachowski', 136, 'Keanu Reeves, Carrie-Anne Moss, Laurence Fishburne', 'A programmer learns that the world he knows is a simulation, and is offered a way out of it.', 95, 5, false],
	['moon', 'jpg', 'Moon', 2009, 'Duncan Jones', 97, 'Sam Rockwell, Kevin Spacey', 'Two weeks from the end of three years alone at a lunar mine, its only worker meets someone he knows very well.', 89, 4, false],
	['interstellar', 'jpg', 'Interstellar', 2014, 'Christopher Nolan', 169, 'Matthew McConaughey, Anne Hathaway, Jessica Chastain', 'With the crops failing, a pilot leaves his children to look for another home through a wormhole near Saturn.', 90, 0, false],
	['arrival', 'jpg', 'Arrival', 2016, 'Denis Villeneuve', 116, 'Amy Adams, Jeremy Renner, Forest Whitaker', 'Twelve ships hang over twelve places. A linguist is asked to learn what their passengers are saying before someone fires.', 95, 5, false],
	['blade-runner-2049', 'png', 'Blade Runner 2049', 2017, 'Denis Villeneuve', 164, 'Ryan Gosling, Harrison Ford, Ana de Armas', 'A replicant who retires his own kind digs up a box of bones that should not exist.', 92, 0, true],
	['dune', 'jpg', 'Dune', 2021, 'Denis Villeneuve', 155, 'Timothée Chalamet, Rebecca Ferguson, Oscar Isaac', 'A duke is given the desert planet that all the spice comes from. His son dreams of what follows.', 88, 0, false],
].map(([slug, kind, title, year, director, minutes, cast, story, score, stars, isListed]) => ({ slug, poster: `${slug}.${kind}`, title, year, director, minutes, cast, story, score, stars, isListed }));

export const filmBySlug = slug => FILMS.find(film => film.slug === slug);
export const decadeOf = film => Math.floor(film.year / 10) * 10;
export const DECADES = [...new Set(FILMS.map(decadeOf))];
export const length = minutes => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;

/** What the forms change, as text: for where the program does not stay in memory, to keep it and to take it up again */
export const kept = () => JSON.stringify(FILMS.map(({ slug, stars, isListed }) => ({ slug, stars, isListed })));
export function restore(text) {
	for (const { slug, stars, isListed } of JSON.parse(text))
		Object.assign(filmBySlug(slug) ?? {}, { stars, isListed });
}

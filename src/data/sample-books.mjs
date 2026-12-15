// Sample shelves and reading years are deliberately partitioned from the catalogue.
/** @type {Array<[string, string, string, number, string, string]>} */
const catalogue = [
 ['the-player-of-games','The Player of Games','Iain M. Banks',1988,'Science fiction','A game so complicated that an entire society fits inside its rules. The pleasure is discovering which parts of that society a brilliant player can’t see.'],
 ['roadside-picnic','Roadside Picnic','Arkady & Boris Strugatsky',1972,'Science fiction','What if our most precious scientific discoveries are the rubbish someone left after lunch? That small shift in scale makes the whole book feel dangerous.'],
 ['the-metamorphosis','The Metamorphosis','Franz Kafka',1915,'Classics','The first worry is the train to work. A very funny choice, right up until the moment it becomes unbearable.'],
 ['pride-and-prejudice','Pride and Prejudice','Jane Austen',1813,'Classics','Watch how often the person with the best line in the room turns out to have misread it.'],
 ['a-canticle-for-leibowitz','A Canticle for Leibowitz','Walter M. Miller Jr.',1959,'Science fiction','An electrical diagram survives as an object of devotion. A book about what slips through the cracks between preserving knowledge and understanding it.'],
 ['the-black-company','The Black Company','Glen Cook',1984,'Fantasy','An army’s physician keeps the company records. The omissions are nearly as revealing as the entries.'],
 ['moby-dick','Moby-Dick','Herman Melville',1851,'Classics','The digressions are the voyage. Take an afternoon for the chapter on the colour white.'],
 ['the-diamond-age','The Diamond Age','Neal Stephenson',1995,'Science fiction','A book that can raise a child comes with an uncomfortable question. Who gets to decide what an educated child looks like?'],
 ['on-writing-a-memoir-of-the-craft','On Writing','Stephen King',2000,'Nonfiction','There’s a practical generosity to showing a page before and after the cuts.'],
 ['the-goblin-emperor','The Goblin Emperor','Katherine Addison',2014,'Fantasy','An accidental emperor learns the court’s grammar of small cruelties. The real suspense is whether he can refuse to learn it.'],
 ['ubik','Ubik','Philip K. Dick',1969,'Science fiction','Everyday objects begin to regress into earlier versions of themselves. Even the ads are in on it.'],
 ['a-fire-upon-the-deep','A Fire Upon the Deep','Vernor Vinge',1992,'Science fiction','One of the many ideas here could have carried a whole novel. Start with a mind distributed across a pack of animals.'],
 ['carrie','Carrie','Stephen King',1974,'Horror','The fragments of official reports make high school feel like an archaeological site.'],
 ['tress-of-the-emerald-sea','Tress of the Emerald Sea','Brandon Sanderson',2023,'Fantasy','A sea made of spores gives a familiar adventure a wonderfully strange set of constraints.'],
 ['the-poppy-war','The Poppy War','R. F. Kuang',2018,'Fantasy','A school story with a very sharp turn.'],
 ['white-fang','White Fang','Jack London',1906,'Classics','The world arrives through the senses of a young wolf. A door is an extraordinary invention from down there.'],
 ['infinite-jest','Infinite Jest','David Foster Wallace',1996,'Literary fiction','A bookmark in the main text and another in the endnotes. A third, perhaps, for the place the whole enterprise went on hold.'],
 ['accelerando','Accelerando','Charles Stross',2005,'Science fiction','The ideas arrive at a rate that makes it hard to miss the people when they leave.']
];
export const shelves=['Favourites','Widely recommended','For the right reader','Finished','Didn’t finish'];
const audience=['For anyone who takes games seriously','For lovers of unsettling mysteries','For commuters','For anyone who enjoys a good argument','For patient readers of future history','For fans of unreliable narrators','For digression enthusiasts','For readers interested in education','For working writers','For readers who love court politics','For fans of strange realities','For readers who like their science fiction big','For horror readers','For fans of fairy tales','For readers who like dark fantasy','For animal lovers','For readers happy to chase footnotes','For fans of high-density science fiction'];
export const books=catalogue.map(([id,title,author,published,genre,note],i)=>({
 id,title,author,published,genre,note,audience:audience[i],number:i,
 shelf:shelves[i<4?0:i<8?1:i<13?2:i<16?3:4],
 read:[2025,2023,2024,2021,2022,2025,2020,2023,2024,2025,2020,2021,2024,2023,2022,2019,2025,2022][i]
}));

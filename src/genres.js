// Genre definitions and a hand-curated artist lookup.
// Spotify's data export contains no genre information, so this dictionary is the only source.
// Add artists freely: keys are matched case-insensitively.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else (root.SpotifyPersona = root.SpotifyPersona || {}).genres = api;
})(typeof self !== "undefined" ? self : this, function () {
  const GENRES = {
    core:    { label: "Metalcore & post-hardcore", word: "Breakdown",  blurb: "You scream along to the breakdown and get misty-eyed in the bridge." },
    punk:    { label: "Pop punk & emo",            word: "Pop Punk",   blurb: "Fast drums, big feelings, and every lyric memorized." },
    metal:   { label: "Metal",                     word: "Metal",      blurb: "Riffs first, questions later." },
    rock:    { label: "Rock & alternative",        word: "Rock",       blurb: "Guitars, choruses and the classics that never left your rotation." },
    indie:   { label: "Indie & folk",              word: "Indie",      blurb: "You found them before the festival lineup did." },
    edm:     { label: "EDM & house",               word: "Main Stage", blurb: "You live for the build and the drop." },
    pop:     { label: "Pop",                       word: "Pop",        blurb: "You know what a perfect chorus is, and you are not ashamed of it." },
    hiphop:  { label: "Hip-hop & R&B",             word: "Hip-Hop",    blurb: "Bars, beats and a strong opinion on who the GOAT is." },
    chill:   { label: "Synthwave, lofi & chill",   word: "Night Drive", blurb: "Neon, reverb and the open road, even when you are at your desk." },
    score:   { label: "Soundtracks & classical",   word: "Soundtrack", blurb: "Your life has a score, and it is mostly from games and films." }
  };

  // Finer styles inside each genre. Styles that share a genre are the "close" ones the Genres tab can group.
  const STYLES = {
    metalcore: { genre: "core", label: "Metalcore" },
    posthardcore: { genre: "core", label: "Post-hardcore" },
    poppunk: { genre: "punk", label: "Pop punk" },
    emo: { genre: "punk", label: "Emo" },
    punkrock: { genre: "punk", label: "Punk rock" },
    heavymetal: { genre: "metal", label: "Heavy metal" },
    melodeath: { genre: "metal", label: "Melodic death metal" },
    powermetal: { genre: "metal", label: "Power & folk metal" },
    extrememetal: { genre: "metal", label: "Deathcore & extreme metal" },
    altrock: { genre: "rock", label: "Alternative rock" },
    hardrock: { genre: "rock", label: "Hard rock & post-grunge" },
    classicrock: { genre: "rock", label: "Classic rock" },
    indierock: { genre: "indie", label: "Indie rock & pop" },
    folk: { genre: "indie", label: "Folk & acoustic" },
    swedishindie: { genre: "indie", label: "Swedish indie" },
    house: { genre: "edm", label: "House" },
    festival: { genre: "edm", label: "Festival EDM" },
    trance: { genre: "edm", label: "Trance" },
    bass: { genre: "edm", label: "Dubstep & drum and bass" },
    eurodance: { genre: "edm", label: "Eurodance & hardstyle" },
    electronica: { genre: "edm", label: "Electronica" },
    modernpop: { genre: "pop", label: "Modern pop" },
    nordicpop: { genre: "pop", label: "Nordic pop" },
    classicpop: { genre: "pop", label: "Classic pop & soul" },
    rap: { genre: "hiphop", label: "Hip-hop" },
    rnb: { genre: "hiphop", label: "R&B" },
    swedishrap: { genre: "hiphop", label: "Swedish hip-hop" },
    synthwave: { genre: "chill", label: "Synthwave" },
    lofi: { genre: "chill", label: "Lofi" },
    downtempo: { genre: "chill", label: "Downtempo & chillwave" },
    games: { genre: "score", label: "Game soundtracks" },
    film: { genre: "score", label: "Film scores" },
    classical: { genre: "score", label: "Classical & piano" }
  };

  const ARTISTS = {
    metalcore: ["Bring Me The Horizon", "Electric Callboy", "Eskimo Callboy", "Beartooth", "Adept", "Asking Alexandria", "The Amity Affliction", "Crown The Empire", "The Plot In You", "Parkway Drive", "Architects", "We Came As Romans", "While She Sleeps", "Wage War", "Northlane", "ERRA", "Sleep Token", "Fit For A King", "Bullet For My Valentine", "Everyone Dies In Utah", "The Browning", "Of Mice & Men", "The Devil Wears Prada", "Caliban", "August Burns Red", "The Ghost Inside", "To the Rats and Wolves", "Memphis May Fire", "Motionless In White", "Ice Nine Kills", "Polaris", "Spiritbox", "Bad Omens", "Killswitch Engage", "As I Lay Dying", "Attila", "Of Virtue", "Invent Animate", "Currents", "Thornhill", "Imminence", "Make Them Suffer", "Novelists", "Annisokay", "Breathe Atlantis", "Bury Tomorrow", "Miss May I", "Ghostkid", "Landmvrks", "Rivers Of Nihil", "Counterparts", "Knocked Loose", "Stick To Your Guns", "Hollow Front"],
    posthardcore: ["A Day To Remember", "Issues", "Sleeping With Sirens", "Enter Shikari", "Our Last Night", "blessthefall", "Holding Absence", "Dance Gavin Dance", "Being As An Ocean", "I See Stars", "Escape the Fate", "Bilmuri", "Alazka", "Falling In Reverse", "Pierce The Veil", "Silverstein", "Underoath", "Dayseeker", "Starset"],
    poppunk: ["The Story So Far", "Neck Deep", "ONE OK ROCK", "Paramore", "Fall Out Boy", "blink-182", "DON BROCO", "MAN WITH A MISSION", "mgk", "Machine Gun Kelly", "Green Day", "Sum 41", "Simple Plan", "Good Charlotte", "All Time Low", "State Champs", "Knuckle Puck", "Real Friends", "Seaway", "Trash Boat", "Waterparks", "Panic! At The Disco", "Yellowcard", "New Found Glory", "Belmont", "Stand Atlantic", "Hey Violet", "Set It Off", "5 Seconds of Summer", "Hollywood Undead", "Avril Lavigne", "YUNGBLUD"],
    emo: ["Hot Mulligan", "Driveways", "Mayday Parade", "Taking Back Sunday", "Jimmy Eat World", "My Chemical Romance", "The Wonder Years", "Boston Manor", "Movements", "Microwave", "Modern Baseball", "Free Throw"],
    punkrock: ["The Offspring", "Bad Religion", "NOFX", "Rise Against", "Billy Talent", "Millencolin", "Dropkick Murphys"],
    heavymetal: ["In This Moment", "Ghost", "Five Finger Death Punch", "Volbeat", "Metallica", "Iron Maiden", "Slipknot", "Rammstein", "System Of A Down", "Disturbed", "Avenged Sevenfold", "Trivium", "Gojira", "Mastodon", "Megadeth", "Slayer", "Pantera", "Judas Priest", "Black Sabbath", "Opeth", "Meshuggah", "Lamb of God", "Machine Head", "Babymetal", "Avatar", "Mustasch", "Plan Three"],
    melodeath: ["The Unguided", "In Flames", "Sonic Syndicate", "Amon Amarth", "Arch Enemy", "Children Of Bodom", "Dark Tranquillity", "Soilwork", "Wintersun", "Dead by April", "Orbit Culture"],
    powermetal: ["Sabaton", "Nightwish", "HammerFall", "Powerwolf", "Dragonforce", "Kamelot", "Epica", "Within Temptation", "Ensiferum", "Eluveitie", "Finntroll", "Korpiklaani", "Turisas", "Alestorm", "Amaranthe", "Battle Beast"],
    extrememetal: ["Lorna Shore", "Behemoth", "Dimmu Borgir", "Thy Art Is Murder", "Whitechapel", "Shadow Of Intent"],
    altrock: ["Foo Fighters", "Linkin Park", "Red Hot Chili Peppers", "Biffy Clyro", "Coldplay", "Gorillaz", "NEEDTOBREATHE", "Kings of Leon", "Muse", "Nirvana", "Pearl Jam", "Soundgarden", "Alice In Chains", "Audioslave", "Rage Against The Machine", "Queens of the Stone Age", "Arctic Monkeys", "The Killers", "Imagine Dragons", "Twenty One Pilots", "The White Stripes", "The Black Keys", "Royal Blood", "Greta Van Fleet", "Mando Diao", "The Hives", "Kent", "Thirty Seconds To Mars", "Placebo", "Weezer", "Oasis", "Blur", "Radiohead", "Amy Macdonald", "Måneskin", "Royal Republic"],
    hardrock: ["Breaking Benjamin", "Papa Roach", "Nickelback", "Staind", "Three Days Grace", "Shinedown", "Seether", "Skillet", "Thousand Foot Krutch", "Lifehouse", "Tenacious D", "Creed", "Evanescence", "Bad Wolves", "Halestorm", "Nothing More", "Badflower"],
    classicrock: ["Simple Minds", "Phil Collins", "Bob Dylan", "Bruce Springsteen", "Bon Jovi", "Queen", "AC/DC", "Guns N' Roses", "The Beatles", "The Rolling Stones", "Led Zeppelin", "Pink Floyd", "Europe", "Roxette", "Def Leppard", "Fleetwood Mac", "Eagles", "Dire Straits", "Toto", "Journey", "Bryan Adams", "Billy Joel", "Elton John", "David Bowie", "Colin Hay", "U2", "The Cure", "Depeche Mode"],
    indierock: ["Phoebe Bridgers", "boygenius", "Arcade Fire", "Vampire Weekend", "Tame Impala", "MGMT", "Foster The People", "Two Door Cinema Club", "alt-J", "The 1975", "Glass Animals", "Cage The Elephant", "Florence + The Machine", "Lana Del Rey", "Lykke Li", "Mitski", "Bleachers", "The National", "Bastille", "Mac DeMarco", "Watsky"],
    folk: ["Jonathan Coulton", "Edward Sharpe & The Magnetic Zeros", "Mumford & Sons", "The Lumineers", "Of Monsters and Men", "Bon Iver", "Fleet Foxes", "Vance Joy", "Hozier", "First Aid Kit", "José González", "The Tallest Man On Earth", "Noah Kahan", "Passenger", "Ben Howard", "Benjamin Francis Leftwich", "Beirut", "Sufjan Stevens"],
    swedishindie: ["Håkan Hellström", "Lars Winnerbäck", "Veronica Maggio", "Miss Li", "Thomas Stenström"],
    house: ["deadmau5", "Lane 8", "Michael Cassette", "Kygo", "Hellberg", "Deepforces", "Kaskade", "Constera", "Adrian Lux", "Eric Prydz", "BUNT.", "John Dahlbäck", "Wolfgang Gartner", "Alex Sayz", "Morgan Page", "Ezitsuj", "Duke Dumont", "Disclosure", "Fred again..", "Rüfüs Du Sol", "Martin Solveig", "Robin Schulz", "Lost Frequencies", "Felix Jaehn", "Klingande"],
    festival: ["Avicii", "Galantis", "David Guetta", "The Chainsmokers", "Zedd", "Calvin Harris", "Vicetone", "Broiler", "Swedish House Mafia", "Axwell /\\ Ingrosso", "Alesso", "Martin Garrix", "Hardwell", "Marshmello", "Alan Walker", "Don Diablo", "Afrojack", "Steve Aoki", "Diplo", "Major Lazer", "Sebastian Ingrosso", "Otto Knows", "Dimitri Vegas & Like Mike", "Nicky Romero", "Mesto", "Tiësto", "Project 46", "Illenium", "Porter Robinson", "Madeon"],
    trance: ["Armin van Buuren", "Above & Beyond", "Rank 1", "Dash Berlin", "Ferry Corsten", "Infected Mushroom", "Seven Lions"],
    bass: ["Pendulum", "Stonebank", "Feint", "Skrillex", "Flux Pavilion", "Knife Party", "Netsky", "Chase & Status", "Rudimental", "Sub Focus", "Wilkinson", "Koan Sound", "Noisia", "Excision", "Virtual Riot"],
    eurodance: ["Scooter", "Wildstylez", "Headhunterz", "Basshunter", "Darude", "Cascada", "Dunderpatrullen", "Pimp! Code"],
    electronica: ["Daft Punk", "Moby", "World Order", "Miike Snow", "Vitalic", "Chemical Brothers", "The Chemical Brothers", "The Prodigy", "Justice", "ODESZA", "Hoffmaestro", "HOFFMAESTRO", "Neil Davidge"],
    modernpop: ["Taylor Swift", "Ed Sheeran", "Ariana Grande", "Dua Lipa", "Harry Styles", "Billie Eilish", "Olivia Rodrigo", "The Weeknd", "Bruno Mars", "Katy Perry", "Lady Gaga", "Rihanna", "Beyoncé", "Justin Bieber", "Shawn Mendes", "Sabrina Carpenter", "Chappell Roan", "Miley Cyrus", "Selena Gomez", "Sia", "Adele", "Sam Smith", "Lewis Capaldi", "Charli xcx", "Lorde", "Halsey", "Camila Cabello", "Maroon 5", "OneRepublic", "One Direction", "Jonas Brothers", "Lizzo", "Doja Cat", "Tate McRae", "Benson Boone", "Teddy Swims", "Gracie Abrams", "Ellie Goulding", "Jess Glynne", "Clean Bandit", "Rita Ora", "Anne-Marie", "James Arthur", "George Ezra", "Tom Odell", "Kelly Clarkson", "P!nk", "Christina Aguilera", "Mika", "Owl City", "Carly Rae Jepsen", "Meghan Trainor", "Bebe Rexha", "Ava Max", "Alec Benjamin", "Lauv", "Conan Gray"],
    nordicpop: ["Zara Larsson", "Tove Lo", "Robyn", "Laleh", "Molly Sandén", "Benjamin Ingrosso", "Darin", "Loreen", "Måns Zelmerlöw", "Markoolio", "Sigrid", "AURORA", "Astrid S", "Dagny"],
    classicpop: ["ABBA", "Madonna", "Michael Jackson", "Whitney Houston", "Britney Spears", "Spice Girls", "Backstreet Boys", "Marvin Gaye", "Amy Winehouse"],
    rap: ["Post Malone", "Childish Gambino", "Drake", "Kendrick Lamar", "Eminem", "Kanye West", "Travis Scott", "J. Cole", "Jay-Z", "Nas", "Tupac", "2Pac", "The Notorious B.I.G.", "Snoop Dogg", "Dr. Dre", "50 Cent", "Lil Wayne", "Nicki Minaj", "Cardi B", "Megan Thee Stallion", "Future", "21 Savage", "Lil Uzi Vert", "Playboi Carti", "Tyler, The Creator", "A$AP Rocky", "Mac Miller", "Logic", "Juice WRLD", "XXXTENTACION", "Lil Nas X", "Outkast", "OutKast", "Wu-Tang Clan", "Run The Jewels", "Macklemore & Ryan Lewis", "Macklemore", "NF", "Hopsin", "Tech N9ne", "Yelawolf", "Stormzy", "Dave", "Central Cee", "Skepta", "Little Simz"],
    rnb: ["SZA", "Frank Ocean", "Daniel Caesar", "Khalid", "Chris Brown", "Usher", "Mary J. Blige", "Alicia Keys"],
    swedishrap: ["Hov1", "Yasin", "Einár", "Petter", "Timbuktu", "Lorentz", "Cherrie", "Greekazo", "Ant Wan", "Asme", "Haval", "Jireel", "Dree Low", "Thrife", "Lamix", "Jaxon"],
    synthwave: ["The Midnight", "FM-84", "Timecop1983", "Gunship", "Kavinsky", "Carpenter Brut", "Perturbator", "Trevor Something", "Home", "Mitch Murder", "Droid Bishop", "Sunglasses Kid", "Michael Oakley", "LeBrock", "Vandal Moon", "Ollie Wride"],
    lofi: ["Lofi Fruits Music", "Nujabes", "Chillhop Music", "Lofi Girl", "Kupla", "Jinsang", "idealism"],
    downtempo: ["Tycho", "Bonobo", "Emancipator", "Boards of Canada", "Washed Out", "Neon Indian", "M83", "Com Truise"],
    games: ["Jeremy Soule", "Russell Brower", "Jason Hayes", "OSRSBeatz", "Nobuo Uematsu", "Koji Kondo", "Yoko Shimomura", "Gareth Coker", "Mick Gordon", "Martin O'Donnell", "Darren Korb", "Austin Wintory", "Lena Raine", "C418", "Toby Fox", "Neal Acree", "Glenn Stafford", "David Arkenstone", "Derek Duke", "Sam Cardon", "Inon Zur", "Marty O'Donnell", "Jesper Kyd", "Kow Otani", "Christopher Larkin"],
    film: ["Hans Zimmer", "John Williams", "Howard Shore", "Ludwig Göransson", "Ramin Djawadi", "Two Steps From Hell", "Thomas Bergersen", "Audiomachine", "Hildur Guðnadóttir", "Joe Hisaishi", "Danny Elfman", "Ennio Morricone", "Bear McCreary", "Gustavo Santaolalla"],
    classical: ["Max Richter", "Ólafur Arnalds", "Ludovico Einaudi", "Yann Tiersen", "Johann Sebastian Bach", "Wolfgang Amadeus Mozart", "Ludwig van Beethoven", "Frédéric Chopin", "Pyotr Ilyich Tchaikovsky", "Antonio Vivaldi", "Claude Debussy", "Erik Satie"]
  };

  const lookup = new Map();
  for (const [style, names] of Object.entries(ARTISTS)) {
    for (const name of names) {
      const key = normalizeName(name);
      if (!lookup.has(key)) lookup.set(key, style);
    }
  }

  function normalizeName(name) {
    return name.trim().toLowerCase();
  }

  /** Returns the style key for an artist, or null when the artist is not in the dictionary. */
  function styleOf(artist) {
    return lookup.get(normalizeName(artist)) || null;
  }

  /** Returns the broad genre key for an artist, or null when the artist is not in the dictionary. */
  function genreOf(artist) {
    const style = styleOf(artist);
    return style ? STYLES[style].genre : null;
  }

  return { GENRES, STYLES, styleOf, genreOf };
});

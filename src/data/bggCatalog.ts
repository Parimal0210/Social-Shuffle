import { Game } from '../types';

export interface BoardGameCatalogEntry {
  name: string;
  genre: string;
  players: string;
  duration: string;
  inLibrary?: boolean;
  libraryGameId?: string;
  externalId?: string;
  hasVerifiedSpecs?: boolean;
}

export const BOARD_GAME_GENRES: string[] = [
  'Strategy',
  'Party',
  'Family',
  'Bluffing',
  'Social Deduction',
  'Card Games',
  'Co-op',
  'Abstract',
  'Euro',
  'Thematic',
  'Team Games',
  'Long Format',
  'Tournament',
  'Dexterity'
];

export function normalizeGameTitle(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[:'’".,!?()-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchLibraryGame(name: string, libraryGames: Game[]): Game | undefined {
  const clean = name.trim().toLowerCase();
  if (!clean) return undefined;
  const exact = libraryGames.find(g => g.name.trim().toLowerCase() === clean);
  if (exact) return exact;
  const norm = normalizeGameTitle(name);
  if (!norm) return undefined;
  return libraryGames.find(g => normalizeGameTitle(g.name) === norm);
}

/**
 * Curated high-speed board game index covering top-ranked modern strategy,
 * euro, thematic, party, co-op, family, card, and abstract games so autocomplete
 * responds in <1ms without waiting for network round-trips.
 */
export const INSTANT_BOARDGAME_CATALOG: BoardGameCatalogEntry[] = [
  // Top Ranked & Heavy / Midweight Strategy
  { name: 'Brass: Birmingham', genre: 'Euro', players: '2-4 Players', duration: '60-120 mins' },
  { name: 'Brass: Lancashire', genre: 'Euro', players: '2-4 Players', duration: '60-120 mins' },
  { name: 'Pandemic Legacy: Season 1', genre: 'Co-op', players: '2-4 Players', duration: '60 mins' },
  { name: 'Pandemic Legacy: Season 2', genre: 'Co-op', players: '2-4 Players', duration: '60 mins' },
  { name: 'Pandemic Legacy: Season 0', genre: 'Co-op', players: '2-4 Players', duration: '60 mins' },
  { name: 'Ark Nova', genre: 'Strategy', players: '1-4 Players', duration: '90-150 mins' },
  { name: 'Gloomhaven', genre: 'Thematic', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Gloomhaven: Jaws of the Lion', genre: 'Thematic', players: '1-4 Players', duration: '30-120 mins' },
  { name: 'Frosthaven', genre: 'Thematic', players: '1-4 Players', duration: '90-180 mins' },
  { name: 'Dune: Imperium', genre: 'Strategy', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Dune: Imperium – Uprising', genre: 'Strategy', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Twilight Imperium: Fourth Edition', genre: 'Long Format', players: '3-6 Players', duration: '240-480 mins' },
  { name: 'Terraforming Mars', genre: 'Strategy', players: '1-5 Players', duration: '90-120 mins' },
  { name: 'Terraforming Mars: Ares Expedition', genre: 'Card Games', players: '1-4 Players', duration: '45-60 mins' },
  { name: 'War of the Ring: Second Edition', genre: 'Thematic', players: '2-4 Players', duration: '150-180 mins' },
  { name: 'Star Wars: Rebellion', genre: 'Thematic', players: '2-4 Players', duration: '180-240 mins' },
  { name: 'Spirit Island', genre: 'Co-op', players: '1-4 Players', duration: '90-120 mins' },
  { name: 'Gaia Project', genre: 'Euro', players: '1-4 Players', duration: '60-150 mins' },
  { name: 'Terra Mystica', genre: 'Euro', players: '2-5 Players', duration: '60-150 mins' },
  { name: 'Age of Innovation', genre: 'Euro', players: '1-5 Players', duration: '40-200 mins' },
  { name: 'Great Western Trail', genre: 'Euro', players: '2-4 Players', duration: '75-150 mins' },
  { name: 'Great Western Trail: Second Edition', genre: 'Euro', players: '1-4 Players', duration: '75-150 mins' },
  { name: 'Great Western Trail: Argentina', genre: 'Euro', players: '1-4 Players', duration: '75-150 mins' },
  { name: 'Great Western Trail: New Zealand', genre: 'Euro', players: '1-4 Players', duration: '75-150 mins' },
  { name: 'Twilight Struggle', genre: 'Strategy', players: '2 Players', duration: '120-180 mins' },
  { name: 'Through the Ages: A New Story of Civilization', genre: 'Long Format', players: '2-4 Players', duration: '120 mins' },
  { name: 'The Castles of Burgundy', genre: 'Euro', players: '2-4 Players', duration: '30-90 mins' },
  { name: 'Scythe', genre: 'Strategy', players: '1-5 Players', duration: '90-115 mins' },
  { name: 'Eclipse: Second Dawn for the Galaxy', genre: 'Long Format', players: '2-6 Players', duration: '60-200 mins' },
  { name: 'Nemesis', genre: 'Thematic', players: '1-5 Players', duration: '90-180 mins' },
  { name: 'Nemesis: Lockdown', genre: 'Thematic', players: '1-5 Players', duration: '90-180 mins' },
  { name: '7 Wonders Duel', genre: 'Strategy', players: '2 Players', duration: '30 mins' },
  { name: '7 Wonders', genre: 'Strategy', players: '2-7 Players', duration: '30 mins' },
  { name: '7 Wonders Architects', genre: 'Family', players: '2-7 Players', duration: '25 mins' },
  { name: 'Concordia', genre: 'Euro', players: '2-5 Players', duration: '90 mins' },
  { name: 'Lost Ruins of Arnak', genre: 'Strategy', players: '1-4 Players', duration: '30-120 mins' },
  { name: 'Root', genre: 'Long Format', players: '2-4 Players', duration: '60-90 mins' },
  { name: 'Arcs', genre: 'Strategy', players: '2-4 Players', duration: '60-120 mins' },
  { name: 'Oath: Chronicles of Empire and Exile', genre: 'Long Format', players: '1-6 Players', duration: '45-150 mins' },
  { name: 'Pax Pamir: Second Edition', genre: 'Strategy', players: '1-5 Players', duration: '45-120 mins' },
  { name: 'John Company: Second Edition', genre: 'Strategy', players: '1-6 Players', duration: '90-240 mins' },
  { name: 'A Feast for Odin', genre: 'Euro', players: '1-4 Players', duration: '30-120 mins' },
  { name: 'Viticulture Essential Edition', genre: 'Euro', players: '1-6 Players', duration: '45-90 mins' },
  { name: 'Wingspan', genre: 'Strategy', players: '1-5 Players', duration: '40-70 mins' },
  { name: 'Wyrmspan', genre: 'Strategy', players: '1-5 Players', duration: '90 mins' },
  { name: 'Finspan', genre: 'Family', players: '1-5 Players', duration: '45-60 mins' },
  { name: 'Everdell', genre: 'Strategy', players: '1-4 Players', duration: '40-80 mins' },
  { name: 'Everdell Farshore', genre: 'Strategy', players: '1-4 Players', duration: '40-80 mins' },
  { name: 'Heat: Pedal to the Metal', genre: 'Family', players: '1-6 Players', duration: '30-60 mins' },
  { name: 'The Crew: Mission Deep Sea', genre: 'Co-op', players: '2-5 Players', duration: '20 mins' },
  { name: 'The Crew: The Quest for Planet Nine', genre: 'Co-op', players: '2-5 Players', duration: '20 mins' },
  { name: 'Sky Team', genre: 'Co-op', players: '2 Players', duration: '15 mins' },
  { name: 'Orléans', genre: 'Euro', players: '2-4 Players', duration: '90 mins' },
  { name: 'Barrage', genre: 'Euro', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Puerto Rico', genre: 'Euro', players: '3-5 Players', duration: '90-150 mins' },
  { name: 'Agricola', genre: 'Euro', players: '1-4 Players', duration: '30-120 mins' },
  { name: 'Caverna: The Cave Farmers', genre: 'Euro', players: '1-7 Players', duration: '30-210 mins' },
  { name: 'Le Havre', genre: 'Euro', players: '1-5 Players', duration: '30-150 mins' },
  { name: 'Power Grid', genre: 'Euro', players: '2-6 Players', duration: '120 mins' },
  { name: 'Food Chain Magnate', genre: 'Euro', players: '2-5 Players', duration: '120-240 mins' },
  { name: 'Lisboa', genre: 'Euro', players: '1-4 Players', duration: '60-150 mins' },
  { name: 'Kanban EV', genre: 'Euro', players: '1-4 Players', duration: '60-180 mins' },
  { name: 'On Mars', genre: 'Euro', players: '1-4 Players', duration: '90-150 mins' },
  { name: 'The Gallerist', genre: 'Euro', players: '1-4 Players', duration: '60-150 mins' },
  { name: 'Vinhos Deluxe Edition', genre: 'Euro', players: '1-4 Players', duration: '60-135 mins' },
  { name: 'Carnegie', genre: 'Euro', players: '1-4 Players', duration: '90-120 mins' },
  { name: 'Obsession', genre: 'Euro', players: '1-4 Players', duration: '30-90 mins' },
  { name: 'Hegemony: Lead Your Class to Victory', genre: 'Strategy', players: '2-4 Players', duration: '90-180 mins' },
  { name: 'Revive', genre: 'Euro', players: '1-4 Players', duration: '90-120 mins' },
  { name: 'Darwin’s Journey', genre: 'Euro', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'The White Castle', genre: 'Euro', players: '1-4 Players', duration: '80 mins' },
  { name: 'The Red Cathedral', genre: 'Euro', players: '1-4 Players', duration: '80 mins' },
  { name: 'Distilled', genre: 'Strategy', players: '1-5 Players', duration: '30-150 mins' },
  { name: 'Earth', genre: 'Strategy', players: '1-5 Players', duration: '45-90 mins' },
  { name: 'Forest Shuffle', genre: 'Card Games', players: '2-5 Players', duration: '60 mins' },
  { name: 'Harmonies', genre: 'Abstract', players: '1-4 Players', duration: '30-45 mins' },
  { name: 'Slay the Spire: The Board Game', genre: 'Co-op', players: '1-4 Players', duration: '30-150 mins' },
  { name: 'SETI: Search for Extraterrestrial Intelligence', genre: 'Euro', players: '1-4 Players', duration: '40-160 mins' },
  { name: 'Endeavor: Deep Sea', genre: 'Strategy', players: '1-4 Players', duration: '60-120 mins' },

  // Modern Classics, Gateway & Family Strategy
  { name: 'Catan', genre: 'Strategy', players: '3-4 Players', duration: '60-120 mins' },
  { name: 'Ticket to Ride', genre: 'Family', players: '2-5 Players', duration: '30-60 mins' },
  { name: 'Ticket to Ride: Europe', genre: 'Strategy', players: '2-5 Players', duration: '30-60 mins' },
  { name: 'Splendor', genre: 'Strategy', players: '2-4 Players', duration: '30 mins' },
  { name: 'Splendor Duel', genre: 'Abstract', players: '2 Players', duration: '30 mins' },
  { name: 'Azul', genre: 'Family', players: '2-4 Players', duration: '30-45 mins' },
  { name: 'Azul: Summer Pavilion', genre: 'Abstract', players: '2-4 Players', duration: '30-45 mins' },
  { name: 'Azul: Stained Glass of Sintra', genre: 'Abstract', players: '2-4 Players', duration: '30-45 mins' },
  { name: 'Azul: Queen’s Garden', genre: 'Abstract', players: '2-4 Players', duration: '45-60 mins' },
  { name: 'Carcassonne', genre: 'Family', players: '2-5 Players', duration: '30-45 mins' },
  { name: 'Cascadia', genre: 'Family', players: '1-4 Players', duration: '30-45 mins' },
  { name: 'Calico', genre: 'Abstract', players: '1-4 Players', duration: '30-45 mins' },
  { name: 'Sagrada', genre: 'Abstract', players: '1-4 Players', duration: '30-45 mins' },
  { name: 'Parks', genre: 'Family', players: '1-5 Players', duration: '30-60 mins' },
  { name: 'Flamecraft', genre: 'Family', players: '1-5 Players', duration: '60 mins' },
  { name: 'The Quacks of Quedlinburg', genre: 'Family', players: '2-4 Players', duration: '45 mins' },
  { name: 'Clank!: A Deck-Building Adventure', genre: 'Strategy', players: '2-4 Players', duration: '30-60 mins' },
  { name: 'Clank! Catacombs', genre: 'Strategy', players: '2-4 Players', duration: '45-90 mins' },
  { name: 'Clank! Legacy: Acquisitions Incorporated', genre: 'Thematic', players: '2-4 Players', duration: '90-120 mins' },
  { name: 'Dominion', genre: 'Card Games', players: '2-4 Players', duration: '30 mins' },
  { name: 'Dominion: Intrigue', genre: 'Card Games', players: '2-4 Players', duration: '30 mins' },
  { name: 'Race for the Galaxy', genre: 'Card Games', players: '2-4 Players', duration: '30-60 mins' },
  { name: 'Roll for the Galaxy', genre: 'Strategy', players: '2-5 Players', duration: '45 mins' },
  { name: 'Res Arcana', genre: 'Card Games', players: '2-4 Players', duration: '30-60 mins' },
  { name: 'It’s a Wonderful World', genre: 'Card Games', players: '1-5 Players', duration: '30-60 mins' },
  { name: 'Space Base', genre: 'Family', players: '2-5 Players', duration: '60 mins' },
  { name: 'Machi Koro', genre: 'Family', players: '2-4 Players', duration: '30 mins' },
  { name: 'Kingdomino', genre: 'Family', players: '2-4 Players', duration: '15-25 mins' },
  { name: 'Queendomino', genre: 'Family', players: '2-4 Players', duration: '25 mins' },
  { name: 'Patchwork', genre: 'Abstract', players: '2 Players', duration: '15-30 mins' },
  { name: 'Jaipur', genre: 'Card Games', players: '2 Players', duration: '30 mins' },
  { name: 'Lost Cities', genre: 'Card Games', players: '2 Players', duration: '30 mins' },
  { name: 'Hive', genre: 'Abstract', players: '2 Players', duration: '20 mins' },
  { name: 'Santorini', genre: 'Abstract', players: '2-4 Players', duration: '20 mins' },
  { name: 'Onitama', genre: 'Abstract', players: '2 Players', duration: '15 mins' },
  { name: 'Chess', genre: 'Abstract', players: '2 Players', duration: '30-60 mins' },
  { name: 'Go', genre: 'Abstract', players: '2 Players', duration: '30-120 mins' },
  { name: 'TAK', genre: 'Abstract', players: '2 Players', duration: '10-40 mins' },
  { name: 'Boop.', genre: 'Abstract', players: '2 Players', duration: '20-30 mins' },
  { name: 'Project L', genre: 'Abstract', players: '1-4 Players', duration: '30 mins' },
  { name: 'Akropolis', genre: 'Abstract', players: '2-4 Players', duration: '25 mins' },
  { name: 'Planet Unknown', genre: 'Family', players: '1-6 Players', duration: '60-80 mins' },
  { name: 'My City', genre: 'Family', players: '2-4 Players', duration: '30 mins' },
  { name: 'Dorfromantik: The Board Game', genre: 'Co-op', players: '1-6 Players', duration: '30-60 mins' },
  { name: 'Camel Up', genre: 'Family', players: '3-8 Players', duration: '30-45 mins' },
  { name: 'The Quest for El Dorado', genre: 'Family', players: '2-4 Players', duration: '30-60 mins' },
  { name: 'Cubitos', genre: 'Family', players: '2-4 Players', duration: '30-60 mins' },
  { name: 'Downforce', genre: 'Family', players: '2-6 Players', duration: '20-40 mins' },
  { name: 'Flamme Rouge', genre: 'Family', players: '2-4 Players', duration: '30-45 mins' },
  { name: 'Ra', genre: 'Strategy', players: '2-5 Players', duration: '45-60 mins' },
  { name: 'Modern Art', genre: 'Strategy', players: '3-5 Players', duration: '45 mins' },
  { name: 'Chinatown', genre: 'Strategy', players: '3-5 Players', duration: '60 mins' },
  { name: 'Zoo Vadis', genre: 'Strategy', players: '3-7 Players', duration: '20-40 mins' },
  { name: 'Bohnanza', genre: 'Card Games', players: '2-7 Players', duration: '45 mins' },
  { name: 'Citadels', genre: 'Bluffing', players: '2-8 Players', duration: '20-60 mins' },
  { name: 'El Grande', genre: 'Strategy', players: '2-5 Players', duration: '60-120 mins' },
  { name: 'Hansa Teutonica', genre: 'Euro', players: '3-5 Players', duration: '45-90 mins' },
  { name: 'Tigris & Euphrates', genre: 'Strategy', players: '2-4 Players', duration: '90 mins' },
  { name: 'Istanbul', genre: 'Euro', players: '2-5 Players', duration: '40-60 mins' },
  { name: 'Five Tribes: The Djinns of Naqala', genre: 'Euro', players: '2-4 Players', duration: '40-80 mins' },
  { name: 'Stone Age', genre: 'Euro', players: '2-4 Players', duration: '60-90 mins' },
  { name: 'Lords of Waterdeep', genre: 'Strategy', players: '2-5 Players', duration: '60-120 mins' },
  { name: 'Raiders of the North Sea', genre: 'Euro', players: '2-4 Players', duration: '60-80 mins' },
  { name: 'Architects of the West Kingdom', genre: 'Euro', players: '1-5 Players', duration: '60-80 mins' },
  { name: 'Paladins of the West Kingdom', genre: 'Euro', players: '1-4 Players', duration: '90-120 mins' },
  { name: 'Tzolk’in: The Mayan Calendar', genre: 'Euro', players: '2-4 Players', duration: '90 mins' },
  { name: 'Teotihuacan: City of Gods', genre: 'Euro', players: '1-4 Players', duration: '90-120 mins' },
  { name: 'Grand Austria Hotel', genre: 'Euro', players: '2-4 Players', duration: '60-120 mins' },
  { name: 'Voyages of Marco Polo', genre: 'Euro', players: '2-4 Players', duration: '40-100 mins' },
  { name: 'Maracaibo', genre: 'Euro', players: '1-4 Players', duration: '30-120 mins' },
  { name: 'Clans of Caledonia', genre: 'Euro', players: '1-4 Players', duration: '30-120 mins' },
  { name: 'Nusfjord', genre: 'Euro', players: '1-5 Players', duration: '20-100 mins' },
  { name: 'Hallertau', genre: 'Euro', players: '1-4 Players', duration: '50-140 mins' },

  // Party, Bluffing, Social Deduction & Word Games
  { name: 'Codenames', genre: 'Party', players: '2-8+ Players', duration: '15 mins' },
  { name: 'Codenames: Duet', genre: 'Co-op', players: '2+ Players', duration: '15-30 mins' },
  { name: 'Codenames: Pictures', genre: 'Party', players: '2-8+ Players', duration: '15 mins' },
  { name: 'Just One', genre: 'Party', players: '3-7 Players', duration: '20 mins' },
  { name: 'So Clover!', genre: 'Team Games', players: '3-6 Players', duration: '30 mins' },
  { name: 'Decrypto', genre: 'Party', players: '3-8 Players', duration: '15-45 mins' },
  { name: 'Wavelength', genre: 'Party', players: '2-12 Players', duration: '30-45 mins' },
  { name: 'Dixit', genre: 'Party', players: '3-8 Players', duration: '30 mins' },
  { name: 'Dixit: Odyssey', genre: 'Party', players: '3-12 Players', duration: '30 mins' },
  { name: 'Mysterium', genre: 'Co-op', players: '2-7 Players', duration: '42 mins' },
  { name: 'Concept', genre: 'Party', players: '4-12 Players', duration: '40 mins' },
  { name: 'Telestrations', genre: 'Party', players: '4-8 Players', duration: '30 mins' },
  { name: 'Monikers', genre: 'Party', players: '4-16 Players', duration: '30-60 mins' },
  { name: 'Herd Mentality', genre: 'Party', players: '4-20 Players', duration: '20 mins' },
  { name: 'Phantom Ink', genre: 'Team Games', players: '4-8 Players', duration: '15 mins' },
  { name: 'Taco Cat Goat Cheese Pizza', genre: 'Party', players: '2-8 Players', duration: '10 mins' },
  { name: 'Exploding Kittens', genre: 'Card Games', players: '2-5 Players', duration: '15 mins' },
  { name: 'Throw Throw Burrito', genre: 'Dexterity', players: '2-6 Players', duration: '15 mins' },
  { name: 'Coup', genre: 'Bluffing', players: '2-6 Players', duration: '15 mins' },
  { name: 'Skull', genre: 'Bluffing', players: '3-6 Players', duration: '15-45 mins' },
  { name: 'Cockroach Poker', genre: 'Bluffing', players: '2-6 Players', duration: '20 mins' },
  { name: 'Sheriff of Nottingham', genre: 'Bluffing', players: '3-5 Players', duration: '60 mins' },
  { name: 'Spicy', genre: 'Bluffing', players: '2-6 Players', duration: '15 mins' },
  { name: 'Love Letter', genre: 'Bluffing', players: '2-6 Players', duration: '20 mins' },
  { name: 'Perudo', genre: 'Bluffing', players: '2-6 Players', duration: '30 mins' },
  { name: 'The Resistance: Avalon', genre: 'Social Deduction', players: '5-10 Players', duration: '30 mins' },
  { name: 'The Resistance', genre: 'Social Deduction', players: '5-10 Players', duration: '30 mins' },
  { name: 'Secret Hitler', genre: 'Social Deduction', players: '5-10 Players', duration: '45 mins' },
  { name: 'Blood on the Clocktower', genre: 'Social Deduction', players: '5-20 Players', duration: '30-120 mins' },
  { name: 'Deception: Murder in Hong Kong', genre: 'Social Deduction', players: '4-12 Players', duration: '20 mins' },
  { name: 'One Night Ultimate Werewolf', genre: 'Social Deduction', players: '3-10 Players', duration: '10 mins' },
  { name: 'Feed the Kraken', genre: 'Social Deduction', players: '5-11 Players', duration: '45-90 mins' },
  { name: 'Werewords', genre: 'Social Deduction', players: '4-10 Players', duration: '10 mins' },
  { name: 'Spyfall', genre: 'Social Deduction', players: '3-8 Players', duration: '15 mins' },
  { name: 'Two Rooms and a Boom', genre: 'Social Deduction', players: '6-30 Players', duration: '7-20 mins' },
  { name: 'Salem 1692', genre: 'Social Deduction', players: '4-12 Players', duration: '20-40 mins' },
  { name: 'Bang! The Dice Game', genre: 'Social Deduction', players: '3-8 Players', duration: '15 mins' },
  { name: 'Captain Sonar', genre: 'Team Games', players: '2-8 Players', duration: '45-60 mins' },
  { name: 'Ready Set Bet', genre: 'Party', players: '2-9 Players', duration: '45-60 mins' },

  // Card, Trick-Taking, Roll & Write, Light & Fast Games
  { name: 'Flip 7', genre: 'Card Games', players: '3-18 Players', duration: '20 mins' },
  { name: 'Scout', genre: 'Card Games', players: '2-5 Players', duration: '15 mins' },
  { name: 'Sea Salt & Paper', genre: 'Card Games', players: '2-4 Players', duration: '30 mins' },
  { name: 'Sushi Go!', genre: 'Card Games', players: '2-5 Players', duration: '15 mins' },
  { name: 'Sushi Go Party!', genre: 'Card Games', players: '2-8 Players', duration: '20 mins' },
  { name: 'Trio', genre: 'Card Games', players: '3-6 Players', duration: '15 mins' },
  { name: 'Odin', genre: 'Card Games', players: '2-6 Players', duration: '15 mins' },
  { name: '6 nimmt!', genre: 'Card Games', players: '2-10 Players', duration: '45 mins' },
  { name: 'No Thanks!', genre: 'Card Games', players: '3-7 Players', duration: '20 mins' },
  { name: 'For Sale', genre: 'Card Games', players: '3-6 Players', duration: '20 mins' },
  { name: 'High Society', genre: 'Card Games', players: '3-5 Players', duration: '15-30 mins' },
  { name: 'Skull King', genre: 'Card Games', players: '2-8 Players', duration: '30 mins' },
  { name: 'Wizard', genre: 'Card Games', players: '3-6 Players', duration: '45 mins' },
  { name: 'The Mind', genre: 'Co-op', players: '2-4 Players', duration: '15 mins' },
  { name: 'Hanabi', genre: 'Co-op', players: '2-5 Players', duration: '25 mins' },
  { name: 'Regicide', genre: 'Co-op', players: '1-4 Players', duration: '15-30 mins' },
  { name: 'The Gang', genre: 'Co-op', players: '3-6 Players', duration: '20 mins' },
  { name: 'Star Realms', genre: 'Card Games', players: '2 Players', duration: '20 mins' },
  { name: 'Marvel Champions: The Card Game', genre: 'Co-op', players: '1-4 Players', duration: '45-90 mins' },
  { name: 'Arkham Horror: The Card Game', genre: 'Co-op', players: '1-2 Players', duration: '60-120 mins' },
  { name: 'Netrunner', genre: 'Card Games', players: '2 Players', duration: '45 mins' },
  { name: 'Radlands', genre: 'Card Games', players: '2 Players', duration: '20-40 mins' },
  { name: 'Air, Land, and Sea', genre: 'Card Games', players: '2 Players', duration: '20 mins' },
  { name: 'Schotten Totten', genre: 'Card Games', players: '2 Players', duration: '20 mins' },
  { name: 'Hanamikoji', genre: 'Card Games', players: '2 Players', duration: '15 mins' },
  { name: 'Fantasy Realms', genre: 'Card Games', players: '2-6 Players', duration: '20 mins' },
  { name: 'Point Salad', genre: 'Card Games', players: '2-6 Players', duration: '15-30 mins' },
  { name: 'Turing Machine', genre: 'Abstract', players: '1-4 Players', duration: '20 mins' },
  { name: 'Cryptid', genre: 'Strategy', players: '3-5 Players', duration: '30-50 mins' },
  { name: 'The Search for Planet X', genre: 'Strategy', players: '1-4 Players', duration: '60-75 mins' },
  { name: 'Cartographers', genre: 'Family', players: '1-100 Players', duration: '30-45 mins' },
  { name: 'Welcome To...', genre: 'Family', players: '1-100 Players', duration: '25 mins' },
  { name: 'Welcome to the Moon', genre: 'Family', players: '1-6 Players', duration: '25-30 mins' },
  { name: 'Railroad Ink: Deep Blue Edition', genre: 'Family', players: '1-6 Players', duration: '20-30 mins' },
  { name: 'That’s Pretty Clever! (Ganz schön clever)', genre: 'Abstract', players: '1-4 Players', duration: '30 mins' },
  { name: 'MicroMacro: Crime City', genre: 'Co-op', players: '1-4 Players', duration: '15-45 mins' },
  { name: 'Sherlock Holmes Consulting Detective', genre: 'Co-op', players: '1-8 Players', duration: '60-120 mins' },
  { name: 'Catan: Cities & Knights', genre: 'Strategy', players: '3-4 Players', duration: '90-120 mins' },
  { name: 'Catan: Seafarers', genre: 'Strategy', players: '3-4 Players', duration: '75 mins' },

  // Area Control, Thematic, Co-op & Dexterity
  { name: 'Blood Rage', genre: 'Strategy', players: '2-4 Players', duration: '60-90 mins' },
  { name: 'Rising Sun', genre: 'Strategy', players: '3-5 Players', duration: '90-120 mins' },
  { name: 'Kemet: Blood and Sand', genre: 'Strategy', players: '2-5 Players', duration: '90-120 mins' },
  { name: 'Inis', genre: 'Strategy', players: '2-4 Players', duration: '60-90 mins' },
  { name: 'Cyclades', genre: 'Strategy', players: '2-5 Players', duration: '60-90 mins' },
  { name: 'Small World', genre: 'Strategy', players: '2-5 Players', duration: '40-80 mins' },
  { name: 'Cosmic Encounter', genre: 'Thematic', players: '3-5 Players', duration: '60-120 mins' },
  { name: 'Dune', genre: 'Long Format', players: '2-6 Players', duration: '120-180 mins' },
  { name: 'Battlestar Galactica: The Board Game', genre: 'Thematic', players: '3-6 Players', duration: '120-180 mins' },
  { name: 'Dead of Winter: A Crossroads Game', genre: 'Thematic', players: '2-5 Players', duration: '60-120 mins' },
  { name: 'Betrayal at House on the Hill', genre: 'Thematic', players: '3-6 Players', duration: '60 mins' },
  { name: 'Mansions of Madness: Second Edition', genre: 'Co-op', players: '1-5 Players', duration: '120-180 mins' },
  { name: 'Eldritch Horror', genre: 'Co-op', players: '1-8 Players', duration: '120-240 mins' },
  { name: 'Pandemic', genre: 'Co-op', players: '2-4 Players', duration: '45 mins' },
  { name: 'Pandemic: Iberia', genre: 'Co-op', players: '2-5 Players', duration: '45 mins' },
  { name: 'Forbidden Island', genre: 'Co-op', players: '2-4 Players', duration: '30 mins' },
  { name: 'Forbidden Desert', genre: 'Co-op', players: '2-5 Players', duration: '45 mins' },
  { name: 'Horrified', genre: 'Co-op', players: '1-5 Players', duration: '60 mins' },
  { name: 'Robinson Crusoe: Adventures on the Cursed Island', genre: 'Co-op', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Sleeping Gods', genre: 'Co-op', players: '1-4 Players', duration: '60-1200 mins' },
  { name: 'Too Many Bones', genre: 'Co-op', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Aeon’s End', genre: 'Co-op', players: '1-4 Players', duration: '60 mins' },
  { name: 'Marvel United', genre: 'Co-op', players: '1-4 Players', duration: '40 mins' },
  { name: 'Unmatched: Battle of Legends', genre: 'Tournament', players: '2-4 Players', duration: '20-40 mins' },
  { name: 'Dice Throne', genre: 'Tournament', players: '2-6 Players', duration: '20-40 mins' },
  { name: 'King of Tokyo', genre: 'Family', players: '2-6 Players', duration: '30 mins' },
  { name: 'King of New York', genre: 'Family', players: '2-6 Players', duration: '40 mins' },
  { name: 'Thunder Road: Vendetta', genre: 'Thematic', players: '2-4 Players', duration: '45-75 mins' },
  { name: 'Survive: Escape from Atlantis!', genre: 'Family', players: '2-4 Players', duration: '45-60 mins' },
  { name: 'Crokinole', genre: 'Dexterity', players: '2-4 Players', duration: '30 mins' },
  { name: 'Klask', genre: 'Dexterity', players: '2 Players', duration: '10 mins' },
  { name: 'Jenga', genre: 'Dexterity', players: '1-8 Players', duration: '20 mins' },
  { name: 'Memoir ’44', genre: 'Strategy', players: '2 Players', duration: '30-60 mins' },
  { name: 'Undaunted: Normandy', genre: 'Strategy', players: '2 Players', duration: '45-60 mins' },
  { name: 'Watergate', genre: 'Strategy', players: '2 Players', duration: '30-60 mins' },
  { name: '1960: The Making of the President', genre: 'Strategy', players: '2 Players', duration: '90-120 mins' },
  { name: 'Sequence', genre: 'Family', players: '2-12 Players', duration: '10-30 mins' },
  { name: 'Rummikub', genre: 'Family', players: '2-4 Players', duration: '60 mins' },
  { name: 'Scrabble', genre: 'Family', players: '2-4 Players', duration: '90 mins' },
  { name: 'Qwirkle', genre: 'Abstract', players: '2-4 Players', duration: '45 mins' },
  { name: 'Blokus', genre: 'Abstract', players: '2-4 Players', duration: '20-30 mins' },
  { name: 'Monopoly Deal', genre: 'Card Games', players: '2-5 Players', duration: '15 mins' },
  { name: 'Uno', genre: 'Card Games', players: '2-10 Players', duration: '30 mins' },
  { name: 'Risk', genre: 'Strategy', players: '2-6 Players', duration: '120 mins' },
  { name: 'Risk Legacy', genre: 'Strategy', players: '3-5 Players', duration: '60 mins' },
  { name: 'Diplomacy', genre: 'Long Format', players: '2-7 Players', duration: '360 mins' },
  { name: 'Mafia / Werewolf', genre: 'Social Deduction', players: '6-20 Players', duration: '30 mins' },
  { name: 'Cluedo (Clue)', genre: 'Family', players: '2-6 Players', duration: '45 mins' },
  { name: 'Scotland Yard', genre: 'Co-op', players: '2-6 Players', duration: '45 mins' },
  { name: 'Power Grid Deluxe', genre: 'Euro', players: '2-6 Players', duration: '120 mins' },
  { name: 'Small World of Warcraft', genre: 'Strategy', players: '2-5 Players', duration: '40-80 mins' },
  { name: 'Sagrada: Artisans', genre: 'Abstract', players: '2-4 Players', duration: '45-60 mins' },
  { name: 'Lords of Vegas', genre: 'Strategy', players: '2-4 Players', duration: '60 mins' },
  { name: 'Acquire', genre: 'Strategy', players: '2-6 Players', duration: '90 mins' },
  { name: 'Canvas', genre: 'Family', players: '1-5 Players', duration: '30 mins' },
  { name: 'Verdant', genre: 'Family', players: '1-5 Players', duration: '30-45 mins' },
  { name: 'Mandala', genre: 'Abstract', players: '2 Players', duration: '20 mins' },
  { name: 'Splendor: Marvel', genre: 'Strategy', players: '2-4 Players', duration: '30 mins' },
  { name: 'Ticket to Ride: Nordic Countries', genre: 'Family', players: '2-3 Players', duration: '30-60 mins' },
  { name: 'Ticket to Ride Legacy: Legends of the West', genre: 'Family', players: '2-5 Players', duration: '20-90 mins' },
  { name: 'Anachrony', genre: 'Euro', players: '1-4 Players', duration: '30-120 mins' },
  { name: 'Trickerion: Legends of Illusion', genre: 'Euro', players: '2-4 Players', duration: '60-180 mins' },
  { name: 'Nucleum', genre: 'Euro', players: '1-4 Players', duration: '60-150 mins' },
  { name: 'Underwater Cities', genre: 'Euro', players: '1-4 Players', duration: '80-150 mins' },
  { name: 'Praga Caput Regni', genre: 'Euro', players: '1-4 Players', duration: '45-150 mins' },
  { name: 'Coimbra', genre: 'Euro', players: '2-4 Players', duration: '60-90 mins' },
  { name: 'Lorenzo il Magnifico', genre: 'Euro', players: '2-4 Players', duration: '60-120 mins' },
  { name: 'Newton', genre: 'Euro', players: '1-4 Players', duration: '90 mins' },
  { name: 'Tiletum', genre: 'Euro', players: '1-4 Players', duration: '60-100 mins' },
  { name: 'Tekhenu: Obelisk of the Sun', genre: 'Euro', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Caylus', genre: 'Euro', players: '2-5 Players', duration: '60-150 mins' },
  { name: 'Keyflower', genre: 'Euro', players: '2-6 Players', duration: '90-120 mins' },
  { name: 'Dominant Species', genre: 'Strategy', players: '2-6 Players', duration: '120-240 mins' },
  { name: 'Suburbia', genre: 'Euro', players: '1-4 Players', duration: '90 mins' },
  { name: 'Castles of Mad King Ludwig', genre: 'Strategy', players: '1-4 Players', duration: '90 mins' },
  { name: 'Galaxy Trucker', genre: 'Family', players: '2-4 Players', duration: '60 mins' },
  { name: 'Mage Knight Board Game', genre: 'Thematic', players: '1-4 Players', duration: '60-240 mins' },
  { name: 'Fields of Arle', genre: 'Euro', players: '1-2 Players', duration: '60-120 mins' },
  { name: 'At the Gates of Loyang', genre: 'Euro', players: '1-4 Players', duration: '60-120 mins' },
  { name: 'Imperial 2030', genre: 'Strategy', players: '2-6 Players', duration: '120-180 mins' },
  { name: '1830: Railways & Robber Barons', genre: 'Long Format', players: '2-7 Players', duration: '180-360 mins' },
  { name: 'Age of Steam', genre: 'Euro', players: '1-6 Players', duration: '120 mins' },
  { name: 'The Great Zimbabwe', genre: 'Euro', players: '2-5 Players', duration: '90-150 mins' },
  { name: 'Indonesia', genre: 'Euro', players: '2-5 Players', duration: '120-240 mins' },
  { name: 'Fury of Dracula', genre: 'Thematic', players: '2-5 Players', duration: '120-180 mins' },
  { name: 'Letters from Whitechapel', genre: 'Thematic', players: '2-6 Players', duration: '90-150 mins' },
  { name: 'Mind MGMT: The Psychic Espionage “Game.”', genre: 'Bluffing', players: '1-5 Players', duration: '45-75 mins' },
  { name: 'Cthulhu: Death May Die', genre: 'Co-op', players: '1-5 Players', duration: '90-120 mins' },
  { name: 'Star Wars: Outer Rim', genre: 'Thematic', players: '1-4 Players', duration: '120-180 mins' },
  { name: 'Xia: Legends of a Drift System', genre: 'Thematic', players: '3-5 Players', duration: '60-180 mins' },
  { name: 'Merchants & Marauders', genre: 'Thematic', players: '2-4 Players', duration: '180 mins' },
  { name: 'Tapestry', genre: 'Strategy', players: '1-5 Players', duration: '90-120 mins' },
  { name: 'Libertalia: Winds of Galecrest', genre: 'Bluffing', players: '1-6 Players', duration: '45-60 mins' },
  { name: 'Apiary', genre: 'Euro', players: '1-5 Players', duration: '60-90 mins' },
  { name: 'Between Two Castles of Mad King Ludwig', genre: 'Family', players: '2-7 Players', duration: '45-60 mins' },
  { name: 'Alchemists', genre: 'Euro', players: '2-4 Players', duration: '120 mins' },
  { name: 'Dungeon Petz', genre: 'Euro', players: '2-4 Players', duration: '90-120 mins' },
  { name: 'Beyond the Sun', genre: 'Euro', players: '2-4 Players', duration: '60-120 mins' },
  { name: 'Dwellings of Eldervale', genre: 'Strategy', players: '1-5 Players', duration: '60-150 mins' },
  { name: 'Voidfall', genre: 'Long Format', players: '1-4 Players', duration: '90-240 mins' },
  { name: 'Sidereal Confluence', genre: 'Strategy', players: '4-9 Players', duration: '120-180 mins' },
  { name: 'Tigris & Euphrates', genre: 'Strategy', players: '2-4 Players', duration: '90 mins' },
  { name: 'Medici', genre: 'Card Games', players: '2-6 Players', duration: '60 mins' },
  { name: 'Princes of Florence', genre: 'Euro', players: '2-5 Players', duration: '75-100 mins' },
  { name: 'Samurai', genre: 'Abstract', players: '2-4 Players', duration: '30-60 mins' },
  { name: 'Through the Desert', genre: 'Abstract', players: '2-5 Players', duration: '45 mins' },
  { name: 'Targi', genre: 'Strategy', players: '2 Players', duration: '60 mins' },
  { name: 'Mandala', genre: 'Abstract', players: '2 Players', duration: '20 mins' },
  { name: 'Patchwork Doodle', genre: 'Family', players: '1-6 Players', duration: '20 mins' },
  { name: 'Next Station: London', genre: 'Family', players: '1-4 Players', duration: '25 mins' },
  { name: 'For Northwood! A Solo Trick-Taking Game', genre: 'Card Games', players: '1 Player', duration: '15-30 mins' },
  { name: 'Challengers!', genre: 'Party', players: '1-8 Players', duration: '45 mins' },
  { name: 'That’s Not a Hat', genre: 'Party', players: '3-8 Players', duration: '15 mins' },
  { name: 'Just One', genre: 'Party', players: '3-7 Players', duration: '20 mins' },
  { name: 'Long Shot: The Dice Game', genre: 'Party', players: '1-8 Players', duration: '25 mins' },
  { name: 'Ito', genre: 'Co-op', players: '2-8 Players', duration: '15-30 mins' }
];

const indexedLocalCatalog = INSTANT_BOARDGAME_CATALOG.map((item, idx) => ({
  ...item,
  lower: item.name.toLowerCase(),
  normalized: normalizeGameTitle(item.name),
  rank: idx
}));

export function searchBoardGameCatalog(
  query: string,
  libraryGames: Game[] = [],
  remoteGames: BoardGameCatalogEntry[] = [],
  limit: number = 12
): BoardGameCatalogEntry[] {
  const q = query.trim().toLowerCase();
  const qNorm = normalizeGameTitle(query);
  if (!q) return [];

  const libMap = new Map<string, Game>();
  libraryGames.forEach(g => {
    libMap.set(normalizeGameTitle(g.name), g);
  });

  const mergedMap = new Map<string, BoardGameCatalogEntry & { score: number }>();

  const consider = (entry: BoardGameCatalogEntry, basePriority: number) => {
    const lower = entry.name.toLowerCase();
    const norm = normalizeGameTitle(entry.name);
    if (!norm) return;

    let matchScore = -1;
    if (lower === q || norm === qNorm) matchScore = 1000;
    else if (lower.startsWith(q) || norm.startsWith(qNorm)) matchScore = 800;
    else if (lower.includes(` ${q}`) || norm.includes(` ${qNorm}`)) matchScore = 600;
    else if (lower.includes(q) || norm.includes(qNorm)) matchScore = 400;

    if (matchScore < 0) return;

    const libMatch = libMap.get(norm);
    const totalScore = matchScore + (libMatch ? 120 : 0) + basePriority;
    const existing = mergedMap.get(norm);
    const hasVerified = Boolean(libMatch || entry.hasVerifiedSpecs);
    if (!existing || totalScore > existing.score) {
      mergedMap.set(norm, {
        name: libMatch ? libMatch.name : entry.name,
        genre: libMatch ? libMatch.category : (existing?.hasVerifiedSpecs ? existing.genre : entry.genre || 'Strategy'),
        players: libMatch ? libMatch.players : (existing?.hasVerifiedSpecs ? existing.players : entry.players || '2-4 Players'),
        duration: libMatch ? libMatch.duration : (existing?.hasVerifiedSpecs ? existing.duration : entry.duration || '45-60 mins'),
        inLibrary: Boolean(libMatch),
        libraryGameId: libMatch?.id,
        externalId: entry.externalId || existing?.externalId,
        hasVerifiedSpecs: hasVerified,
        score: totalScore
      });
    } else if (entry.externalId && !existing.externalId) {
      existing.externalId = entry.externalId;
    }
  };

  libraryGames.forEach((g, idx) => {
    consider(
      {
        name: g.name,
        genre: g.category,
        players: g.players,
        duration: g.duration,
        inLibrary: true,
        libraryGameId: g.id,
        hasVerifiedSpecs: true
      },
      100 - Math.min(idx, 50)
    );
  });

  indexedLocalCatalog.forEach(item => {
    consider({ ...item, hasVerifiedSpecs: true }, 60 - Math.min(item.rank * 0.1, 40));
  });

  remoteGames.forEach((item, idx) => {
    consider({ ...item, hasVerifiedSpecs: false }, 35 - Math.min(idx * 0.1, 30));
  });

  return Array.from(mergedMap.values())
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ score: _score, ...rest }) => rest);
}

const clientDetailsCache = new Map<string, { genre: string; players: string; duration: string }>();

export function lookupLocalCatalogGame(name: string): BoardGameCatalogEntry | undefined {
  const norm = normalizeGameTitle(name);
  if (!norm) return undefined;
  return indexedLocalCatalog.find(i => i.normalized === norm);
}

export async function fetchBoardGameDetails(
  externalId: string
): Promise<{ genre: string; players: string; duration: string } | null> {
  const cleanId = String(externalId || '').replace(/[^0-9]/g, '');
  if (!cleanId) return null;
  const cached = clientDetailsCache.get(cleanId);
  if (cached) return cached;
  try {
    const res = await fetch(`/api/catalog/boardgames/${encodeURIComponent(cleanId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.genre && data.players && data.duration) {
      const specs = {
        genre: String(data.genre),
        players: String(data.players),
        duration: String(data.duration)
      };
      clientDetailsCache.set(cleanId, specs);
      return specs;
    }
    return null;
  } catch {
    return null;
  }
}

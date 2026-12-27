export type MatchCategory = "Franchise" | "International" | "Legends";

export interface MatchMeta {
  id: string;
  title: string;
  teams: [string, string];
  venue: string;
  category: MatchCategory;
  players: [string[], string[]];
  seedBalls: number;
}

export const DEFAULT_MATCH_ID = "demo";

export const MATCHES: MatchMeta[] = [
  {
    id: DEFAULT_MATCH_ID,
    title: "Mumbai Meteors v Punjab Panthers",
    teams: ["Mumbai Meteors", "Punjab Panthers"],
    venue: "Wankhede, Mumbai",
    category: "Franchise",
    players: [
      ["Arjun", "Dev", "Kabir", "Ishan", "Rohan", "Vivaan", "Aarav", "Neel", "Yash", "Zaid", "Om"],
      ["Farhan", "Gurpreet", "Harsh", "Imran", "Jai", "Karan", "Lakshya", "Manav", "Nikhil", "Parth", "Ravi"],
    ],
    seedBalls: 0,
  },
  {
    id: "blr-csk",
    title: "Bengaluru Bolts v Chennai Chargers",
    teams: ["Bengaluru Bolts", "Chennai Chargers"],
    venue: "Chinnaswamy, Bengaluru",
    category: "Franchise",
    players: [
      ["Virat", "Rajat", "Devdutt", "Krunal", "Jitesh", "Suyash", "Swapnil", "Rasikh", "Bhuvneshwar", "Yashpal", "Mayank"],
      ["Ruturaj", "Rachin", "Shivam", "Ravindra", "Deepak", "Khaleel", "Mukesh", "Tushar", "Pathirana", "Noor", "Anshul"],
    ],
    seedBalls: 54,
  },
  {
    id: "kol-hyd",
    title: "Kolkata Knights v Hyderabad Hurricanes",
    teams: ["Kolkata Knights", "Hyderabad Hurricanes"],
    venue: "Eden Gardens, Kolkata",
    category: "Franchise",
    players: [
      ["Ajinkya", "Venkatesh", "Rinku", "Angkrish", "Ramandeep", "Varun", "Harshit", "Vaibhav", "Anukul", "Manish", "Sakariya"],
      ["Abhishek", "Nitish", "Heinrich", "Kamindu", "IshanK", "Pat", "Shami", "Harshal", "Zampa", "Unadkat", "Simarjeet"],
    ],
    seedBalls: 132,
  },
  {
    id: "del-raj",
    title: "Delhi Dynamos v Jaipur Royals",
    teams: ["Delhi Dynamos", "Jaipur Royals"],
    venue: "Arun Jaitley, Delhi",
    category: "Franchise",
    players: [
      ["Axar", "Rahul", "Abishek", "Karun", "Ashutosh", "Sameer", "Kuldeep", "Natrajan", "Mohit", "Vipraj", "Tristan"],
      ["Sanju", "Yashasvi", "Riyan", "Dhruv", "Shimron", "Shubham", "Sandeep", "TusharR", "Maheesh", "Hasaranga", "Akash"],
    ],
    seedBalls: 28,
  },
  {
    id: "ahm-lko",
    title: "Ahmedabad Aces v Lucknow Legends",
    teams: ["Ahmedabad Aces", "Lucknow Legends"],
    venue: "Narendra Modi, Ahmedabad",
    category: "Franchise",
    players: [
      ["Shubman", "Sai", "Jos", "Shahrukh", "Washington", "RahulT", "Rashid", "Siraj", "Prasidh", "Ishant", "SaiK"],
      ["Rishabh", "Aiden", "Nicholas", "Ayush", "Abdul", "Shahbaz", "Bishnoi", "Avesh", "MayankY", "Akashdeep", "Shardul"],
    ],
    seedBalls: 96,
  },
  {
    id: "pun-guj",
    title: "Pune Patriots v Gujarat Giants",
    teams: ["Pune Patriots", "Gujarat Giants"],
    venue: "MCA Stadium, Pune",
    category: "Franchise",
    players: [
      ["Prithvi", "Suryakumar", "Tilak", "Nehal", "Suryansh", "Tanush", "Shams", "TusharP", "Pradeep", "Rajvardhan", "Satyajeet"],
      ["Priyank", "Urvin", "Chintan", "Hemang", "Ripal", "Kshitij", "Arzan", "Tejas", "Siddharth", "Jaydev", "Ravisrinivasan"],
    ],
    seedBalls: 18,
  },
  {
    id: "koc-ban",
    title: "Kochi Kings v Bangalore Strikers",
    teams: ["Kochi Kings", "Bangalore Strikers"],
    venue: "JLN Stadium, Kochi",
    category: "Franchise",
    players: [
      ["RohanK", "SachinB", "Salman", "Vishnu", "Mohammed", "Jalaj", "Basil", "Nedumankuzhy", "Sreesanth", "Akshay", "Vaisakh"],
      ["ManishP", "Smaran", "Abhinav", "Luvnith", "ShreyasG", "Vijaykumar", "Vidwath", "Koushik", "Ronit", "HardikR", "Shubhang"],
    ],
    seedBalls: 112,
  },
  {
    id: "sur-nag",
    title: "Surat Spartans v Nagpur Knights",
    teams: ["Surat Spartans", "Nagpur Knights"],
    venue: "Lalabhai, Surat",
    category: "Franchise",
    players: [
      ["Harvik", "Saurav", "Chirag", "Prerak", "Vishvaraj", "Dharmendra", "Chetan", "Yuvraj", "Parthiv", "Sheldon", "Samarth"],
      ["Faiz", "Atharva", "KarunN", "Apoorv", "JiteshS", "HarshD", "Umesh", "Darshan", "YashT", "Aditya", "Nachiket"],
    ],
    seedBalls: 42,
  },
  {
    id: "che-mum",
    title: "Chennai Superstars v Mumbai Mariners",
    teams: ["Chennai Superstars", "Mumbai Mariners"],
    venue: "Chepauk, Chennai",
    category: "Franchise",
    players: [
      ["Narayan", "Baba", "Vijay", "ShahrukhK", "Murugan", "Sonu", "SandeepW", "Trilok", "Gurjapneet", "Manimaran", "Achyuth"],
      ["AjinkyaR", "AngkrishM", "Sarfaraz", "Musheer", "ShivamD", "HardikP", "Bumrah", "Royston", "MohitA", "TusharD", "AtharvaA"],
    ],
    seedBalls: 140,
  },
  {
    id: "ind-aus",
    title: "India XI v Australia XI",
    teams: ["India XI", "Australia XI"],
    venue: "MCG, Melbourne",
    category: "International",
    players: [
      ["Surya", "Gill", "Jaiswal", "Pant", "Hardik", "Dube", "Jadeja", "KuldeepY", "Arshdeep", "Jasprit", "ShamiI"],
      ["Head", "Marsh", "Warner", "Maxwell", "Inglis", "Stoinis", "David", "Cummins", "Starc", "Hazlewood", "ZampaA"],
    ],
    seedBalls: 84,
  },
  {
    id: "eng-sa",
    title: "England XI v South Africa XI",
    teams: ["England XI", "South Africa XI"],
    venue: "Lord's, London",
    category: "International",
    players: [
      ["Salt", "Buttler", "Brook", "Livingstone", "Bethell", "Curran", "RashidA", "Archer", "Wood", "Topley", "Atkinson"],
      ["DeKock", "Hendricks", "Markram", "Klaasen", "Miller", "Stubbs", "Jansen", "Maharaj", "Rabada", "Nortje", "Shamsi"],
    ],
    seedBalls: 66,
  },
  {
    id: "nz-pak",
    title: "New Zealand XI v Pakistan XI",
    teams: ["New Zealand XI", "Pakistan XI"],
    venue: "Eden Park, Auckland",
    category: "International",
    players: [
      ["Allen", "Conway", "Williamson", "Ravindra", "Mitchell", "Phillips", "Chapman", "Santner", "Boult", "Ferguson", "Sodhi"],
      ["Babar", "Rizwan", "Fakhar", "Saim", "Iftikhar", "Shadab", "Imad", "Shaheen", "Rauf", "Naseem", "Abrar"],
    ],
    seedBalls: 126,
  },
  {
    id: "wi-sl",
    title: "West Indies XI v Sri Lanka XI",
    teams: ["West Indies XI", "Sri Lanka XI"],
    venue: "Kensington Oval, Barbados",
    category: "International",
    players: [
      ["King", "Charles", "Pooran", "Hope", "Powell", "Russell", "Shepherd", "Hosein", "Joseph", "Motie", "McCoy"],
      ["Nissanka", "Mendis", "Asalanka", "KaminduM", "Shanaka", "HasarangaS", "Theekshana", "PathiranaS", "Madushanka", "Chameera", "Wellalage"],
    ],
    seedBalls: 36,
  },
  {
    id: "ind-eng",
    title: "India Legends v England Lions",
    teams: ["India Legends", "England Lions"],
    venue: "The Oval, London",
    category: "Legends",
    players: [
      ["Sachin", "Sehwag", "Gambhir", "Dravid", "YuvrajS", "Raina", "Dhoni", "Pathan", "Harbhajan", "Zaheer", "Nehra"],
      ["Pietersen", "Strauss", "Bell", "Collingwood", "Flintoff", "Prior", "Swann", "Broad", "Anderson", "Sidebottom", "Harmison"],
    ],
    seedBalls: 104,
  },
  {
    id: "aus-nz",
    title: "Australia A v New Zealand A",
    teams: ["Australia A", "New Zealand A"],
    venue: "SCG, Sydney",
    category: "Legends",
    players: [
      ["Ponting", "Hayden", "Gilchrist", "Hussey", "Symonds", "Watson", "Clarke", "Lee", "Warne", "McGrath", "Gillespie"],
      ["McCullum", "Fleming", "Astle", "Taylor", "Oram", "Cairns", "Vettori", "Bond", "Mills", "Styris", "Tuffey"],
    ],
    seedBalls: 14,
  },
];

export const MATCH_BY_ID = new Map(MATCHES.map((m) => [m.id, m]));
export const getMatch = (id: string): MatchMeta | undefined => MATCH_BY_ID.get(id);

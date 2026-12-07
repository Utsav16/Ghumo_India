// What travellers run into in India, and what to do about it. Every tip names where it comes from.
// Checked on 5 Dec 2026 against official pages (e-Visa portal, ASI, the Taj Mahal site), GOV.UK travel advice,
// WHO, Seat61 and the Wikivoyage articles Ghumo stores for each destination (edit dates below).
// Rules change: travellers should check the official source before they act on them.

export const CHECKED = '5 Dec 2026';

export interface Src { label: string; url: string }
export interface Tip { text: string; src?: Src[] }
export interface ScamLine { id: string; they: string; you: string; src: Src[] }

const wv = (title: string, edited: string): Src =>
  ({ label: 'Wikivoyage: ' + title.replace(/_/g, ' ') + ' (edited ' + edited + ')', url: 'https://en.wikivoyage.org/wiki/' + title });

export const S = {
  fcdoSafety: { label: 'GOV.UK: safety and security', url: 'https://www.gov.uk/foreign-travel-advice/india/safety-and-security' },
  fcdoEntry: { label: 'GOV.UK: entry requirements', url: 'https://www.gov.uk/foreign-travel-advice/india/entry-requirements' },
  evisa: { label: 'Indian e-Visa site', url: 'https://indianvisaonline.gov.in/evisa/tvoa.html' },
  airSuvidha: { label: 'Air Suvidha (official)', url: 'https://airsuvidha.civilaviation.gov.in/' },
  seat61: { label: 'Seat61: trains in India (15 Oct 2026)', url: 'https://www.seat61.com/India.htm' },
  taj: { label: 'Taj Mahal official site', url: 'https://www.tajmahal.gov.in/' },
  asiOrder: { label: 'ASI order of 2 Dec 2026', url: 'https://asi.nic.in/admin/whatsnew/download/1172' },
  biennale: { label: 'India Biennale tickets', url: 'https://indiabiennale.culture.gov.in/booking-ticket/book' },
  cdc: { label: 'CDC: India', url: 'https://wwwnc.cdc.gov/travel/destinations/traveler/none/india' },
  who: { label: 'WHO: rabies', url: 'https://www.who.int/news-room/fact-sheets/detail/rabies' },
  holidays: { label: 'timeanddate.com: holidays 2027 (provisional)', url: 'https://www.timeanddate.com/holidays/india/2027' },
  rajasthan: { label: 'Rajasthan Tourism: fairs and festivals', url: 'https://www.tourism.rajasthan.gov.in/fairs-and-festivals.html' },
  boi: { label: 'Bureau of Immigration', url: 'https://boi.gov.in/' },
  india: { label: 'Wikivoyage: India (read 5 Dec 2026)', url: 'https://en.wikivoyage.org/wiki/India' },
  delhiMetro: { label: 'Delhi Airport: metro', url: 'https://www.newdelhiairport.in/to-and-from-airport/metro/' },
  delhiCabs: { label: 'Delhi Airport: cabs and taxis', url: 'https://www.newdelhiairport.in/to-and-from-airport/cab-or-taxi/' },
  delhi: wv('Delhi', '21 Nov 2026'),
  agra: wv('Agra', '5 Oct 2026'),
  jaipur: wv('Jaipur', '20 Nov 2026'),
  udaipur: wv('Udaipur', '27 Nov 2026'),
  jodhpur: wv('Jodhpur', '1 Dec 2026'),
  varanasi: wv('Varanasi', '6 Nov 2026'),
  rishikesh: wv('Rishikesh', '24 Nov 2026'),
  mumbai: wv('Mumbai', '26 Nov 2026'),
  goa: wv('Goa', '29 Oct 2026'),
  kochi: wv('Kochi', '10 Oct 2026'),
  alleppey: wv('Alappuzha', '3 Dec 2026'),
  hampi: wv('Hampi', '30 Nov 2026'),
  coorg: wv('Kodagu', '27 Aug 2026'),
  gokarna: wv('Gokarna', '26 Mar 2026'),
} satisfies Record<string, Src>;

/** Things touts say, and what to do. Shown on arrival, on city pages and on the Safety page. */
export const SCAMS: ScamLine[] = [
  { id: 'hotel', they: '"Your hotel is closed / full / burned down. I know a better one."',
    you: 'Call your hotel yourself, on your own phone. Never let a driver or stranger call for you.', src: [S.delhi, S.fcdoSafety] },
  { id: 'office', they: '"That is the wrong office. The government tourist office is here."',
    you: 'In Delhi the Government of India Tourist Office is at 88 Janpath, Connaught Place. Other "tourist offices" are travel agents.', src: [S.delhi] },
  { id: 'train', they: '"You need a boarding pass for the train." / "The foreigners\' booking office is closed."',
    you: 'Trains have no boarding pass. At New Delhi station the International Tourist Bureau is one flight up, above platform 1. Ignore anyone who stops you on the way.', src: [S.delhi, S.seat61] },
  { id: 'tickets', they: '"I can get you a confirmed berth" / "Buy your train tickets from me."',
    you: 'Book only on IRCTC, at a station counter or tourist bureau, or with a well-known seller.', src: [S.jodhpur, S.seat61, S.fcdoSafety] },
  { id: 'shop', they: '"Come and see my uncle\'s shop, just for tea."',
    you: 'Guides and drivers get a commission, often about 50%, added to your price. Say no, or buy at a government fixed-price emporium.', src: [S.agra, S.udaipur] },
  { id: 'gems', they: '"Carry these gems home and sell them for a big profit."',
    you: 'Always a scam: you pay a lot for worthless stones. Never carry or ship goods for anyone.', src: [S.jaipur, S.rishikesh] },
  { id: 'meter', they: '"The meter is broken."',
    you: 'Use a prepaid taxi booth or an app cab, or agree the full price before you get in. Charging above the meter is against the law.', src: [S.india, S.mumbai] },
  { id: 'dayhire', they: '"Day tour by car, very cheap" ... then extra for parking, petrol and lunch.',
    you: 'Agree one all-in price that covers time, petrol, lunch and parking, before you start.', src: [S.jaipur] },
  { id: 'cremation', they: '"Give money for wood for a poor family\'s cremation."',
    you: 'At the cremation ghats this is a scam. You do not have to pay to watch respectfully from a distance.', src: [S.varanasi] },
  { id: 'snack', they: '"Have some tea, a biscuit, a special lassi."',
    you: 'Do not take food or drinks from strangers. Travellers have been drugged and robbed (laced biscuits or tea, bhang).', src: [S.jodhpur, S.varanasi, S.fcdoSafety] },
  { id: 'websites', they: 'Websites offering a "fast-track" e-Visa or health form for a fee.',
    you: 'Use only the official sites: indianvisaonline.gov.in for the e-Visa and airsuvidha.civilaviation.gov.in for the health form.', src: [S.evisa, S.fcdoEntry] },
  { id: 'houseboat', they: 'Touts offering houseboats at the jetty.',
    you: 'Book a houseboat through an operator, not a tout who takes a commission. Get what is included (air-conditioning hours, meals) in writing.', src: [S.alleppey] },
  { id: 'antiques', they: '"Genuine antique, very old."',
    you: 'Many "antiques" were made recently. Pay only what it is worth to you as a souvenir.', src: [S.kochi] },
];

export interface SeasonTip extends Tip { months: number[] }

export interface CityAdvice {
  arrive?: Tip[];
  around?: Tip[];
  scams?: string[]; // ids in SCAMS
  rules?: Tip[];
  women?: Tip[];
  water?: Tip[];
  wildlife?: Tip[];
  buy?: Tip[];
  season?: SeasonTip[];
}

export const CITY: Record<string, CityAdvice> = {
  delhi: {
    arrive: [
      { text: 'Terminal 3: the Airport Express metro (Orange Line) runs to New Delhi railway station. Terminal 1 is on the Magenta Line. Metro helpline 155370.', src: [S.delhiMetro] },
      { text: 'Prepaid taxis and app cabs (Uber, Ola) run day and night from all terminals. Do not take rides from people who approach you inside.', src: [S.delhiCabs, S.fcdoSafety] },
    ],
    scams: ['hotel', 'office', 'train', 'shop', 'meter'],
    rules: [{ text: 'Until 21 Mar 2027, 11 monuments (Red Fort, Qutub Minar, Humayun\'s Tomb and others) take only the India Biennale Pass: ₹100 for a day, ₹200 for 3 days, ₹400 for a week.', src: [S.asiOrder, S.biennale] }],
    women: [{ text: 'The first coach of every metro train is for women only.', src: [S.delhi] }],
    season: [
      { months: [10, 11, 12, 1, 2], text: 'Smog season (Oct–Feb), worst Dec–Feb: check the air quality, carry an N95 mask, and plan indoor sights on bad days.', src: [S.delhi] },
      { months: [12, 1], text: 'Fog in late December and early January delays trains and flights: leave spare time for connections.', src: [S.agra, S.fcdoSafety] },
    ],
  },
  agra: {
    rules: [{ text: 'The Taj Mahal is closed every Friday. It opens 30 minutes before sunrise and closes 30 minutes before sunset. No drones, no food inside; tripods need permission.', src: [S.taj] }],
    scams: ['shop', 'gems', 'meter'],
    buy: [{ text: 'Never let anyone lead you to a shop: their commission (often 50%) goes on your price. Prices usually settle near 40% of the first quote.', src: [S.agra] }],
    around: [{ text: 'Touts and hawkers wait at every monument. Inside the Taj Mahal itself you are left in peace.', src: [S.agra] }],
    season: [{ months: [12, 1], text: 'Thick winter fog (late Dec–early Jan) slows every train: add spare time.', src: [S.agra] }],
  },
  jaipur: {
    scams: ['gems', 'dayhire', 'shop'],
    buy: [{ text: 'The gem scam: friendly locals, sometimes with an auto driver, offer a "business" of carrying gems home. It is always a scam.', src: [S.jaipur] }],
    around: [{ text: 'A composite ticket covers the main monuments (for sale at each of them). Check the current price at the counter.', src: [S.jaipur] }],
  },
  udaipur: {
    arrive: [{ text: 'Use the prepaid taxi booth at the airport (it cost ₹650 to the city in 2019).', src: [S.udaipur] }],
    buy: [{ text: 'Rajasthali, the government fixed-price emporium at Chetak Circle, is a good place to learn fair handicraft prices.', src: [S.udaipur] }],
    scams: ['shop'],
  },
  jodhpur: {
    scams: ['snack', 'tickets', 'shop'],
    rules: [{ text: 'People have been drugged and robbed after eating biscuits or drinking tea from strangers.', src: [S.jodhpur] }],
  },
  varanasi: {
    scams: ['cremation', 'snack', 'shop'],
    rules: [
      { text: 'Many temples are closed to non-Hindus.', src: [S.varanasi] },
      { text: 'Kashi Vishwanath: no bags, phones or pens inside the main temple (they are allowed in the corridor).', src: [S.varanasi] },
      { text: 'Bhang (cannabis) lassis are strong and last for hours; tourists have been robbed after drinking them.', src: [S.varanasi] },
    ],
    around: [{ text: 'Take care in the old lanes after dark.', src: [S.varanasi] }],
  },
  rishikesh: {
    rules: [
      { text: 'The sale of meat, fish and eggs is banned, and alcohol is banned in this holy town.', src: [S.rishikesh] },
      { text: 'Choosing a yoga course: "Yoga Alliance" is a private US registry, not a government accreditation. Try a class before you pay for a course.', src: [S.rishikesh] },
    ],
    scams: ['gems'],
    wildlife: [{ text: 'Monkeys steal food and can be aggressive: keep snacks out of sight.', src: [S.rishikesh] }],
    season: [{ months: [3, 4, 5, 9, 10, 11], text: 'Good rafting season (Sep–Nov and Mar–May).', src: [S.rishikesh] }],
  },
  mumbai: {
    around: [{ text: 'Unless you take a prepaid taxi, ask taxis to use the meter.', src: [S.mumbai] }],
    women: [{ text: 'Local trains have ladies\' compartments, marked with green and yellow stripes on the platform walls.', src: [S.mumbai] }],
    water: [{ text: 'Do not swim at the city beaches, above all in the rains: people drown every year.', src: [S.mumbai] }],
    season: [{ months: [6, 7, 8, 9], text: 'Monsoon (Jun–Sep): the city floods two or three times a season and travel to the airport can be disrupted.', src: [S.mumbai] }],
    scams: ['meter'],
  },
  goa: {
    arrive: [{ text: 'Goa has two airports, Dabolim (GOI) and Manohar International at Mopa: check which one your flight uses.', src: [S.goa] }],
    around: [{ text: 'Uber and Ola cars are banned in Goa. Use local taxis or the Goa Miles app, and agree the fare first.', src: [S.goa] }],
    water: [
      { text: 'The safe swimming season is November to early May. Most beaches have no flags or lifeguards.', src: [S.goa, S.fcdoSafety] },
    ],
    women: [{ text: 'Avoid isolated beaches when alone, at any time of day.', src: [S.fcdoSafety] }],
    season: [{ months: [6, 7, 8, 9, 10], text: 'Monsoon: beach huts close, and there is no diving from June to mid-October.', src: [S.goa] }],
  },
  kochi: {
    arrive: [{ text: 'At the airport, take a receipt from the prepaid taxi counter in arrivals, then walk to the prepaid taxi stand.', src: [S.kochi] }],
    rules: [{ text: 'Hartals (political strikes) can shut the city: ask your hotel and avoid travelling on those days.', src: [S.kochi] }],
    scams: ['antiques'],
    season: [{ months: [6, 7, 8, 9, 10], text: 'Heavy rain floods some roads; watch for open drains.', src: [S.kochi] }],
  },
  alleppey: {
    scams: ['houseboat'],
  },
  hampi: {
    around: [{ text: 'A combined ticket (₹600 for foreign visitors) covers several monuments and the museum for one day: plan them together.', src: [S.hampi] }],
    wildlife: [{ text: 'Watch out for monkeys.', src: [S.hampi] }],
    season: [{ months: [6, 7, 8], text: 'June–August the coracle ferries stop (the river is high): the other bank is then a 40 km trip by road.', src: [S.hampi] }],
  },
  coorg: {
    wildlife: [{ text: 'In wet weather, watch for leeches on wet grass and in bathrooms.', src: [S.coorg] }],
  },
  gokarna: {
    rules: [{ text: 'Carrying cannabis can mean jail, with no sympathy from consulates.', src: [S.gokarna] }],
    water: [{ text: 'Ask locally before you swim: the currents can be very strong.', src: [S.gokarna, S.fcdoSafety] }],
  },
  chikmagalur: {},
};

export interface PlaceRule {
  dest: string;
  name: string;
  match: RegExp;
  hours?: string;
  closedOn?: number; // 0 = Sunday ... 5 = Friday
  tickets?: Array<[string, string]>;
  rules?: string[];
  src: Src[];
}

const AGRA_TICKET = (foreign: string, indian: string): Array<[string, string]> => [['Foreign visitors', foreign], ['Indian citizens', indian], ['Children under 15', 'Free']];

export const PLACE_RULES: PlaceRule[] = [
  { dest: 'agra', name: 'Taj Mahal', match: /^taj mahal$/i, hours: 'From 30 minutes before sunrise to 30 minutes before sunset', closedOn: 5,
    tickets: [['Foreign visitors', '₹1,100 (₹50 less online)'], ['SAARC and BIMSTEC citizens', '₹540'], ['Indian citizens', '₹50'],
      ['Main mausoleum', '₹200 more'], ['Children under 15', 'Free']],
    rules: ['Drones are banned in and around the Taj. No food inside. Tripods need permission.'], src: [S.taj] },
  { dest: 'agra', name: 'Agra Fort', match: /^agra fort$/i, tickets: AGRA_TICKET('₹650', '₹50'), src: [S.taj] },
  { dest: 'agra', name: 'Fatehpur Sikri', match: /fatehpur sikri/i, tickets: AGRA_TICKET('₹610', '₹50'), src: [S.taj] },
  { dest: 'agra', name: "I'timad-ud-Daulah's Tomb", match: /(itim|i.tim)[aā]d.ud.daulah/i, tickets: AGRA_TICKET('₹310', '₹30'), src: [S.taj] },
  { dest: 'agra', name: "Akbar's Tomb", match: /akbar.?s tomb|sikandra/i, tickets: AGRA_TICKET('₹310', '₹30'), src: [S.taj] },
  { dest: 'agra', name: 'Mehtab Bagh', match: /mehtab bagh/i, tickets: AGRA_TICKET('₹300', '₹25'), src: [S.taj] },
  { dest: 'varanasi', name: 'Kashi Vishwanath Temple', match: /kashi vishwanath/i, rules: ['No bags, phones or pens inside the main temple; they are allowed in the corridor.'], src: [S.varanasi] },
];

/** Notices that apply between two dates and then expire on their own. */
export interface Notice { id: string; dest: string; from: string; until: string; match?: RegExp; title: string; text: string; link: Src; src: Src[] }

export const NOTICES: Notice[] = [
  { id: 'biennale', dest: 'delhi', from: '2026-12-04', until: '2027-03-21',
    match: /red fort|qut[ub]+ minar|humayun|hauz khas|jantar mantar|purana qila|kotla|firoz shah|feroz shah|safdarjung|tughlaqabad|sultan garhi|khan.?i.?khana/i,
    title: 'India Biennale Pass needed (4 Dec 2026 – 21 Mar 2027)',
    text: 'ASI tickets are suspended at 11 Delhi monuments (Red Fort, Qutub Minar, Humayun\'s Tomb, Hauz Khas, Jantar Mantar, Purana Qila, Kotla Firoz Shah, Safdarjung\'s Tomb, Tughlaqabad Fort, Sultan Garhi, Khan-i-Khana). Entry is with the India Biennale Pass: ₹100 a day, ₹200 for 3 days, ₹400 for a week.',
    link: S.biennale, src: [S.asiOrder] },
];

/** Festivals and holidays that change crowds, closures, prices or alcohol sales. */
export interface TripEvent { name: string; start: string; end?: string; where: 'india' | string[]; note: string; src: Src[]; tentative?: boolean }

const H = [S.holidays];
export const EVENTS: TripEvent[] = [
  { name: 'Christmas', start: '2026-12-25', where: ['goa', 'kochi', 'mumbai'], note: 'Very busy in Goa: book stays early; prices rise.', src: H },
  { name: 'Kite Festival (Makar Sankranti)', start: '2027-01-14', where: ['jaipur'], note: 'Kites everywhere; a great day to be on a rooftop.', src: [S.rajasthan] },
  { name: 'Republic Day', start: '2027-01-26', where: 'india', note: 'National holiday. Often a dry day (no alcohol sales); parades and road closures in Delhi.', src: H },
  { name: 'Jaipur Literature Festival', start: '2027-02-01', end: '2027-02-05', where: ['jaipur'], note: 'Big crowds: book stays early.', src: [S.rajasthan] },
  { name: 'Udaipur World Music Festival', start: '2027-02-09', end: '2027-02-11', where: ['udaipur'], note: 'Busy city; book early.', src: [S.rajasthan] },
  { name: 'Eid al-Fitr (date depends on the moon)', start: '2027-03-10', where: 'india', note: 'Holiday; some shops close.', src: H, tentative: true },
  { name: 'Rajasthan Festival', start: '2027-03-17', end: '2027-03-19', where: ['jaipur'], note: 'Celebrations across the city.', src: [S.rajasthan] },
  { name: 'Holi', start: '2027-03-22', where: 'india', note: 'Colour festival: big street crowds; wear old clothes, and expect some shops to close.', src: [S.holidays, S.rajasthan] },
  { name: 'Good Friday', start: '2027-03-26', where: ['goa', 'kochi', 'mumbai'], note: 'Holiday; some offices close.', src: H },
  { name: 'Gangaur and Mewar Festival', start: '2027-04-09', end: '2027-04-11', where: ['jaipur', 'udaipur'], note: 'Processions and crowds in the old cities.', src: [S.rajasthan] },
  { name: 'Independence Day', start: '2027-08-15', where: 'india', note: 'National holiday; often a dry day.', src: H },
  { name: 'Ganesh Chaturthi', start: '2027-09-04', where: ['mumbai', 'goa'], note: 'Mumbai\'s biggest festival: huge crowds and road closures for about 10 days.', src: H },
  { name: 'Onam', start: '2027-09-12', where: ['kochi', 'alleppey'], note: 'Kerala\'s harvest festival: boat races and feasts; busy travel.', src: H },
  { name: 'Gandhi Jayanti', start: '2027-10-02', where: 'india', note: 'National holiday; usually a dry day.', src: H },
  { name: 'Durga Puja and Dussehra', start: '2027-10-05', end: '2027-10-09', where: 'india', note: 'Festival crowds; trains and flights fill up.', src: H },
  { name: 'Diwali', start: '2027-10-29', where: 'india', note: 'Festival of lights: trains, flights and hotels fill up and prices rise; fireworks make the air worse in the north.', src: H },
  { name: 'Christmas and New Year', start: '2027-12-24', end: '2027-12-31', where: ['goa', 'kochi', 'mumbai'], note: 'Peak season in Goa: book early.', src: H },
];

// ---------- national advice, by topic ----------

export const ARRIVAL_STEPS: Array<{ when: string; title: string; tips: Tip[] }> = [
  { when: '72 hours before', title: 'Fill in the e-Arrival card', tips: [
    { text: 'Foreign visitors must fill it in online before reaching immigration, in the 72 hours before arrival. It is not a visa.', src: [S.fcdoEntry, S.evisa] }] },
  { when: '24 hours before', title: 'Fill in the Air Suvidha health declaration', tips: [
    { text: 'Mandatory for all international passengers arriving in India, up to 24 hours before arrival. Use only the official Air Suvidha site.', src: [S.fcdoEntry, S.airSuvidha] }] },
  { when: 'On the plane', title: 'Have these ready', tips: [
    { text: 'Your passport, a copy of your e-Visa approval, your hotel\'s address and phone number, and the e-Arrival and Air Suvidha confirmations.', src: [S.evisa] }] },
  { when: 'At customs', title: 'Declare what you must', tips: [
    { text: 'Declare more than US$5,000 in cash. There are limits on bringing Indian rupees in.', src: [S.fcdoEntry] },
    { text: 'Vapes are banned, even to bring in. Satellite phones and GPS devices are illegal without a licence.', src: [S.fcdoSafety] },
  ] },
  { when: 'In arrivals', title: 'Money and phone', tips: [
    { text: 'ATMs usually pay out at most ₹10,000 at a time. Refuse "pay in your home currency" (it is often 7% or more worse).', src: [S.india] },
    { text: 'A SIM needs your passport and visa: buy it at the operator\'s own store or airport counter, or set up an eSIM before you fly. Free Wi-Fi often needs a code sent to an Indian number.', src: [S.india] },
  ] },
  { when: 'Leaving the airport', title: 'Get to your hotel safely', tips: [
    { text: 'Use a prepaid taxi counter, an app cab at its official pickup point, or the airport metro. Do not hail taxis on the street, especially at night.', src: [S.fcdoSafety] },
    { text: 'If your hotel sends a driver, make sure they identify themselves properly before you set off. Agree a code word with the hotel in advance.', src: [S.fcdoSafety] },
    { text: 'If anyone says your hotel is closed or full, call the hotel yourself.', src: [S.delhi] },
  ] },
];

export const MONEY: Tip[] = [
  { text: 'Cards work in many hotels and bigger shops; carry cash for small shops, autos and markets. Bring two different cards.', src: [S.india] },
  { text: 'UPI (India\'s phone payments) is hard to set up without an Indian bank account or number.', src: [S.india] },
  { text: 'ATMs usually pay out at most ₹10,000 at a time; fees vary by bank and card. Always choose to be charged in rupees.', src: [S.india] },
  { text: 'Tipping has traditionally been small or none; it is illegal for taxi and auto drivers to charge above the meter.', src: [S.india] },
];

export const PHONE: Tip[] = [
  { text: 'Every Indian SIM needs ID checks: shops often refuse foreigners, so go to the operator\'s own store with your passport and visa, or use an eSIM.', src: [S.india] },
  { text: 'Many free Wi-Fi networks and some apps send a code to an Indian number: keep the SIM active.', src: [S.india] },
];

export const HEALTH: Tip[] = [
  { text: 'See a doctor or travel clinic about vaccines (for example hepatitis A and typhoid) and malaria, weeks before you go.', src: [S.cdc] },
  { text: 'Coming from a country with yellow fever risk? You need proof of vaccination.', src: [S.fcdoEntry] },
  { text: 'Tap water is not safe to drink. Fruit you peel and packaged snacks are safe; milk must be boiled.', src: [S.india] },
  { text: 'Upset stomach: drink plenty with oral rehydration salts. See a doctor for blood in stools, a high fever, or if it lasts more than two days.' },
  { text: 'Bitten or scratched by a dog, monkey or bat: wash the wound with soap and water for at least 15 minutes, then get to a hospital for the rabies vaccine within 24 hours, even for a scratch.', src: [S.who, S.india] },
];

export const LAWS: Tip[] = [
  { text: 'Cannabis (ganja, charas) is illegal; only bhang from government-licensed shops is legal.', src: [S.india] },
  { text: 'Most states set the drinking age at 21, and some days are "dry days" with no alcohol sales.', src: [S.india] },
  { text: 'Vapes are banned. Satellite phones and GPS devices are illegal without a licence. Drones are banned at the Taj Mahal.', src: [S.fcdoSafety, S.taj] },
  { text: 'Some places have their own rules: Rishikesh bans meat, eggs and alcohol; some Varanasi temples are only for Hindus.', src: [S.rishikesh, S.varanasi] },
];

export const RESPECT: Tip[] = [
  { text: 'Take your shoes off at temples, mosques and in people\'s homes.', src: [S.india] },
  { text: 'Cover shoulders and knees at religious sites; cover your head in gurdwaras. Ask before photographing people.' },
  { text: 'You may be asked for selfies often: it is fine to say no, with a smile.' },
];

export const WOMEN: Tip[] = [
  { text: 'Harassment by men, alone or in groups, is common. Avoid isolated places, including beaches, when alone at any time of day.', src: [S.fcdoSafety] },
  { text: 'Use women-only options: the first coach of Delhi metro trains, ladies\' compartments on Mumbai local trains.', src: [S.delhi, S.mumbai] },
  { text: 'Do not hail taxis on the street at night; use app cabs and share your trip with someone.', src: [S.fcdoSafety] },
];

export const LGBTQ: Tip[] = [
  { text: 'Same-sex relationships are legal in India; same-sex marriage is not. There is a risk of harassment and discrimination, especially outside big cities.', src: [S.fcdoSafety] },
];

export const ROADS: Tip[] = [
  { text: 'Avoid travelling at night and in fog: accidents are common in low visibility.', src: [S.fcdoSafety] },
  { text: 'Trains are safer than buses for long trips.', src: [S.india] },
  { text: 'Avoid walking alone at night in quiet lanes.', src: [S.india] },
];

export const OVERNIGHT: Tip[] = [
  { text: 'Lock or chain your bag to the berth, and keep valuables on you.' },
  { text: 'Do not accept food or drinks from strangers: travellers have been drugged and robbed.', src: [S.jodhpur, S.fcdoSafety] },
  { text: 'Save your ticket (PNR) and passport copy offline. The railway helpline is 139.' },
];

export const WATER: Tip[] = [
  { text: 'There are strong currents off many coasts and in rivers; most beaches have no flags, signs or lifeguards.', src: [S.fcdoSafety] },
  { text: 'Tourist boats rarely carry life jackets: ask, and bring your own if you can.', src: [S.fcdoSafety] },
];

export const SCAMMED: Tip[] = [
  { text: 'In danger: call 112. Card, bank or UPI fraud: call 1930 straight away, so the money can be stopped.' },
  { text: 'Tourist helpline 1363 (or 1800-11-1363), 24 hours, in English, Hindi and 10 other languages.' },
  { text: 'Report the crime at a police station and ask for a written report (an FIR): insurers ask for it.' },
  { text: 'Tell your bank or card company, and change passwords if your phone was taken.' },
];

export const LOST_PASSPORT: Tip[] = [
  { text: 'Report the loss to the police and get a written report.' },
  { text: 'Contact your embassy or high commission for a new passport or an emergency travel document.' },
  { text: 'Your Indian visa was in the old passport: ask your embassy and the FRRO (e-FRRO portal) what you need before you can leave India.' },
];

export const CLAIMS: Tip[] = [
  { text: 'Call your insurer before treatment when you can; many hospitals ask for payment or proof of insurance first.' },
  { text: 'Keep everything: itemised bills, receipts, the discharge summary, prescriptions and any police report.' },
  { text: 'For a serious problem, go to a big private hospital in a city.' },
];

export const DAILY: Tip[] = [
  { text: 'Toilets: carry tissues and hand sanitiser; malls, cafés, big hotels and ticketed monuments usually have clean toilets.' },
  { text: 'Many monuments mean long walks, steps and uneven paths: ask at the entrance about wheelchairs, and plan fewer sights a day.' },
  { text: 'Stay somewhere with a 24-hour front desk and power backup, and read recent reviews about noise.' },
];

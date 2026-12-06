// Which celebration today is for the organisation's country, and how the site dresses for it: a greeting, the
// day's colours for the band under the header, a small badge on the logo and what drifts down the screen once.
// Worked out in the browser from the date and the country code; nothing is stored on the server or sent anywhere.
// Same idea as IMOYE's src/lib/season.ts, with the public-holiday list built in (no outside service).
//
// Also recognised: United Nations international days. A national day of mourning or remembrance is never listed
// here, and a UN day of reflection is named quietly, with nothing moving. Not done: weather seasons (rains, harmattan).

export type SeasonKey = 'newyear' | 'christmas' | 'easter' | 'eid' | 'national' | 'africa' | 'workers' | 'un'
export type Season = {
  key: SeasonKey
  greeting: string
  line: string
  /** Three colours for the band under the header. */
  colours: [string, string, string]
  /** Tailwind classes for the greeting strip. */
  tone: string
  /** Decoration only: the badge on the logo and the pieces that drift down. Emoji, so nothing is downloaded. */
  badge: string
  pieces: string[]
}

const LOOK: Record<SeasonKey, Pick<Season, 'colours' | 'tone' | 'badge' | 'pieces'>> = {
  newyear: { colours: ['#3B4A8C', '#D4A23C', '#0F172A'], tone: 'border-indigo-200 bg-indigo-50 text-indigo-950', badge: '🎆', pieces: ['🎆', '✨', '🎉', '🎇', '✨', '🎊', '🎆'] },
  christmas: { colours: ['#A3271F', '#D4A23C', '#1F6B3A'], tone: 'border-rose-200 bg-rose-50 text-rose-950', badge: '🎄', pieces: ['❄️', '🎄', '⭐', '❄️', '🎁', '⭐', '❄️'] },
  easter: { colours: ['#8E7CC3', '#E8B966', '#5E8A4A'], tone: 'border-violet-200 bg-violet-50 text-violet-950', badge: '🌷', pieces: ['🥚', '🐣', '🌷', '🥚', '🐥', '🌷', '🥚'] },
  eid: { colours: ['#1F6B3A', '#D4A23C', '#2F8674'], tone: 'border-emerald-200 bg-emerald-50 text-emerald-950', badge: '🌙', pieces: ['🌙', '⭐', '✨', '🌙', '⭐', '✨', '🌙'] },
  national: { colours: ['#1F6B3A', '#D4A23C', '#B85F41'], tone: 'border-amber-200 bg-amber-50 text-amber-950', badge: '🎉', pieces: ['🎉', '🎊', '🎉', '✨', '🎊', '🎉', '🎊'] },
  africa: { colours: ['#B85F41', '#D4A23C', '#1F6B3A'], tone: 'border-amber-200 bg-amber-50 text-amber-950', badge: '🌍', pieces: ['🌍', '✨', '🎉', '🌍', '✨', '🎊', '🌍'] },
  workers: { colours: ['#0F766E', '#D4A23C', '#334155'], tone: 'border-teal-200 bg-teal-50 text-teal-950', badge: '🤝', pieces: [] },
  // United Nations blue; each day brings its own badge and pieces (UN_DAYS).
  un: { colours: ['#009EDB', '#FFFFFF', '#1F6B3A'], tone: 'border-sky-200 bg-sky-50 text-sky-950', badge: '🕊️', pieces: [] },
}

// A country's own days, as month-day. Fixed dates only; checked against each country's public-holiday calendar from
// memory in December 2026, so correct a line here if a country has changed a day.
const OWN_DAYS: Record<string, Array<[md: string, name: string]>> = {
  NG: [['10-01', 'Independence Day'], ['06-12', 'Democracy Day']],
  KE: [['06-01', 'Madaraka Day'], ['10-20', 'Mashujaa Day'], ['12-12', 'Jamhuri Day']],
  GH: [['03-06', 'Independence Day'], ['07-01', 'Republic Day']],
  ZA: [['04-27', 'Freedom Day'], ['06-16', 'Youth Day'], ['08-09', "National Women's Day"], ['09-24', 'Heritage Day']],
  RW: [['07-01', 'Independence Day'], ['07-04', 'Liberation Day']],
  TZ: [['04-26', 'Union Day'], ['12-09', 'Independence Day']],
  UG: [['10-09', 'Independence Day']],
  ET: [['03-02', 'Adwa Victory Day'], ['05-28', 'National Day']],
  SN: [['04-04', 'Independence Day']], CI: [['08-07', 'Independence Day']], CM: [['05-20', 'National Day']],
  BJ: [['08-01', 'Independence Day']], TG: [['04-27', 'Independence Day']], SL: [['04-27', 'Independence Day']],
  LR: [['07-26', 'Independence Day']], GM: [['02-18', 'Independence Day']], ZM: [['10-24', 'Independence Day']],
  ZW: [['04-18', 'Independence Day']], MW: [['07-06', 'Independence Day']], EG: [['07-23', 'Revolution Day']],
  BW: [['09-30', 'Independence Day']], NA: [['03-21', 'Independence Day']], MZ: [['06-25', 'Independence Day']],
  AO: [['11-11', 'Independence Day']], DZ: [['07-05', 'Independence Day'], ['11-01', 'Revolution Day']],
  MA: [['11-18', 'Independence Day'], ['07-30', 'Throne Day']], TN: [['03-20', 'Independence Day']],
  LY: [['12-24', 'Independence Day']], SS: [['07-09', 'Independence Day']], SO: [['07-01', 'Independence Day']],
  DJ: [['06-27', 'Independence Day']], ER: [['05-24', 'Independence Day']], BI: [['07-01', 'Independence Day']],
  CD: [['06-30', 'Independence Day']], CG: [['08-15', 'Independence Day']], GA: [['08-17', 'Independence Day']],
  GQ: [['10-12', 'Independence Day']], CF: [['08-13', 'Independence Day']], TD: [['08-11', 'Independence Day']],
  NE: [['08-03', 'Independence Day'], ['12-18', 'Republic Day']], ML: [['09-22', 'Independence Day']],
  BF: [['08-05', 'Independence Day']], GN: [['10-02', 'Independence Day']], GW: [['09-24', 'Independence Day']],
  MR: [['11-28', 'Independence Day']], CV: [['07-05', 'Independence Day']], ST: [['07-12', 'Independence Day']],
  KM: [['07-06', 'Independence Day']], MG: [['06-26', 'Independence Day']], MU: [['03-12', 'Independence Day']],
  SC: [['06-29', 'Independence Day']], LS: [['10-04', 'Independence Day']], SZ: [['09-06', 'Independence Day']],
  US: [['07-04', 'Independence Day']],
}

// Christmas and Western Easter are greeted where they are public holidays. An unknown country ('') gets both.
const NO_CHRISTMAS = new Set(['DZ', 'LY', 'MA', 'MR', 'SO', 'TN', 'EG', 'DJ', 'KM', 'ET', 'ER'])
// Ethiopia and Eritrea keep Christmas on 7 January, and Easter by the Orthodox calendar (not greeted here).
const ORTHODOX_CHRISTMAS = new Set(['ET', 'ER'])
// Where Eid is a public holiday.
const EID = new Set(['DZ', 'EG', 'LY', 'MA', 'MR', 'TN', 'SD', 'SS', 'SO', 'DJ', 'KM', 'NG', 'NE', 'ML', 'SN', 'GM', 'GN', 'GW', 'SL', 'BF', 'TD', 'CM', 'CI', 'GH', 'TG', 'BJ', 'KE', 'TZ', 'UG', 'ET', 'ER', 'RW', 'BI', 'MW', 'MU'])
// Eid follows the moon and is confirmed days before, so these are the EXPECTED first days. The greeting shows on
// that day and the next. ponytail: a short hand-kept table; add a year each year, or read a calendar service if
// the site ever gets one.
const EID_DAYS: Array<[day: string, name: string]> = [
  ['2027-03-10', 'Eid al-Fitr'], ['2027-05-17', 'Eid al-Adha'],
  ['2028-02-27', 'Eid al-Fitr'], ['2028-05-05', 'Eid al-Adha'],
]
// United Nations international days, the same everywhere. Each has its own badge; a day of celebration also has
// pieces that drift down, a day of reflection (AIDS, refugees, poverty, humanitarian workers) stays still.
// A country's own day, a religious season, Africa Day and 1 May come first when they fall on the same date.
const UN_DAYS: Array<[md: string, name: string, badge: string, line: string, pieces?: string[]]> = [
  ['03-08', "International Women's Day", '♀️', 'Celebrating the women who lead and build institutions.', ['💜', '🌸', '✨', '💜', '🌸', '✨', '💜']],
  ['03-22', 'World Water Day', '💧', 'Safe water for everyone.', ['💧', '💦', '💧', '🌊', '💧', '💦', '💧']],
  ['04-07', 'World Health Day', '⚕️', 'Thank you to everyone working for health.', ['💚', '✨', '💚', '🩺', '💚', '✨', '💚']],
  ['04-22', 'International Mother Earth Day', '🌍', 'One planet, cared for together.', ['🌱', '🌍', '🍃', '🌱', '🌳', '🍃', '🌱']],
  ['06-05', 'World Environment Day', '🌳', 'One planet, cared for together.', ['🌱', '🌳', '🍃', '🌱', '🌳', '🍃', '🌱']],
  ['06-20', 'World Refugee Day', '🕊️', 'Standing with people forced to leave home.'],
  ['06-23', 'United Nations Public Service Day', '🏛️', 'Thank you to everyone who serves the public.', ['🏛️', '✨', '👏', '✨', '🏛️', '✨', '👏']],
  ['07-18', 'Nelson Mandela International Day', '✊', 'Give some of today to others.', ['✊', '✨', '🕊️', '✨', '✊', '✨', '🕊️']],
  ['08-12', 'International Youth Day', '🌟', 'Celebrating young people and the future they are building.', ['🌟', '✨', '🎉', '🌟', '✨', '🎉', '🌟']],
  ['08-19', 'World Humanitarian Day', '🤝', 'Honouring humanitarian workers everywhere.'],
  ['09-21', 'International Day of Peace', '🕊️', 'Peace begins with fair and trusted institutions.', ['🕊️', '✨', '🕊️', '🤍', '🕊️', '✨', '🕊️']],
  ['10-16', 'World Food Day', '🌾', 'Food for everyone, everywhere.', ['🌾', '🌽', '🍚', '🌾', '🥬', '🌽', '🌾']],
  ['10-17', 'International Day for the Eradication of Poverty', '🤲', 'Working towards a world without poverty.'],
  ['10-24', 'United Nations Day', '🌐', 'Working together across nations.', ['🌐', '✨', '🕊️', '✨', '🌐', '✨', '🕊️']],
  ['11-20', "World Children's Day", '🧒', 'For every child, every right.', ['🎈', '⭐', '🎈', '🪁', '🎈', '⭐', '🎈']],
  ['12-01', 'World AIDS Day', '🎗️', 'Remembering those we have lost and supporting those living with HIV.'],
  ['12-03', 'International Day of Persons with Disabilities', '♿', 'Institutions that include everyone.', ['💙', '✨', '💙', '🤝', '💙', '✨', '💙']],
  ['12-05', 'International Volunteer Day', '🙌', 'Thank you to everyone who gives their time.', ['🙌', '✨', '💛', '✨', '🙌', '✨', '💛']],
  ['12-09', 'International Anti-Corruption Day', '⚖️', 'Integrity and accountability, every day.', ['⚖️', '✨', '🛡️', '✨', '⚖️', '✨', '🛡️']],
  ['12-10', 'Human Rights Day', '🕊️', 'Dignity and rights for everyone.', ['🕊️', '✨', '💙', '✨', '🕊️', '✨', '💙']],
]
const AFRICA_DAY = '05-25'
const NOT_AFRICA = new Set(['UK', 'GB', 'US'])
const NO_MAY_DAY = new Set(['UK', 'GB', 'US'])

const shift = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10)

/** Easter Sunday (Western churches) for a year, as YYYY-MM-DD. */
export function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), dayOfMonth = ((h + l - 7 * m + 114) % 31) + 1
  return `${year}-${String(month).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`
}

/** Today as YYYY-MM-DD on the reader's own clock. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * The celebration for a day in a country, or null on an ordinary day.
 * `country` is the two-letter code on the organisation's profile ('' when not chosen yet); `countryName` is for the line.
 */
export function season(day: string, country: string, countryName = ''): Season | null {
  const year = Number(day.slice(0, 4)), md = day.slice(5)
  const make = (key: SeasonKey, greeting: string, line: string): Season => ({ key, greeting, line, ...LOOK[key] })

  if (md === '01-01') return make('newyear', 'Happy New Year', `Welcome to ${year}. A fresh start for everyone.`)
  if (md === '12-31') return make('newyear', "Happy New Year's Eve", `The last day of ${year}. Thank you for the work you did this year.`)

  // A country's own day comes before a season that happens to cover it (Kenya's Jamhuri Day, Libya's Independence Day).
  const own = OWN_DAYS[country]?.find(([d]) => d === md)
  if (own) return make('national', `Happy ${own[1]}`, countryName ? `Celebrating with everyone in ${countryName}.` : 'A day to celebrate together.')

  if (ORTHODOX_CHRISTMAS.has(country)) {
    if (md === '01-07') return make('christmas', 'Merry Christmas', 'Wishing you and your team a joyful Genna.')
  } else if (!NO_CHRISTMAS.has(country)) {
    if (md === '12-25') return make('christmas', 'Merry Christmas', 'Wishing you and your team a joyful day.')
    if (md === '12-26') return make('christmas', 'Happy Boxing Day', 'A day to rest and share.')
    if (md >= '12-18' && md <= '12-24') {
      const left = 25 - Number(md.slice(3))
      return make('christmas', 'Christmas is coming', left === 1 ? 'Tomorrow is Christmas Day.' : `${left} days to Christmas Day.`)
    }
    if (md >= '12-27' && md <= '12-30') return make('christmas', "Season's greetings", 'Enjoy the holidays.')
    const sunday = easter(year)
    if (day === sunday) return make('easter', 'Happy Easter', 'Wishing you and your team a joyful day.')
    if (day === shift(sunday, 1)) return make('easter', 'Happy Easter Monday', 'Enjoy the holiday.')
  }

  if (EID.has(country)) {
    const eid = EID_DAYS.find(([d]) => day === d || day === shift(d, 1))
    if (eid) return make('eid', 'Eid Mubarak', `Wishing you and your team a blessed ${eid[1]}.`)
  }

  if (country && md === AFRICA_DAY && !NOT_AFRICA.has(country)) return make('africa', 'Happy Africa Day', 'Celebrating the continent and the institutions that serve it.')
  if (country && md === '05-01' && !NO_MAY_DAY.has(country)) return make('workers', "Happy Workers' Day", 'Thank you for the work you do.')

  const un = UN_DAYS.find(([d]) => d === md)
  if (un) return { ...make('un', `Today is ${un[1]}`, un[3]), badge: un[2], pieces: un[4] ?? [] }
  return null
}

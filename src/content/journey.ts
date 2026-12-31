export type JourneyEntry = {
  id: string; when: 'Now' | 'Also'; kind: string; title: string; role: string; text: string
  link?: { label: string; url: string } | { label: string; work: string }
  /** Which line drawing the 3D banner shows. */
  art: 'arches' | 'face' | 'branches' | 'stack'
}

export const journey: JourneyEntry[] = [
  {
    id: 'aitm', when: 'Now', kind: 'Degree', title: 'Anjuman Institute of Technology', art: 'arches',
    role: 'B.E. Computer Science (AI & ML), expected 2027',
    text: 'Data structures, machine learning, databases and networks at AITM Bhatkal, with a project running alongside almost every subject.',
  },
  {
    id: 'cognistream', when: 'Now', kind: 'Final-year project', title: 'CogniStream', art: 'face',
    role: 'Team of three',
    text: 'A lecture player that notices when a student looks confused, pauses, and explains the last 30 seconds in simpler words.',
    link: { label: 'Open project', work: 'cognistream' },
  },
  {
    id: 'opensource', when: 'Also', kind: 'Open source', title: 'Five tools on GitHub', art: 'branches',
    role: 'Faultline, Papercheck, Benchmate, Deskhand, Daybatch',
    text: 'I take existing projects, with permission or under their licence, learn how they work, and add what is missing. Every repo credits the original authors.',
    link: { label: 'GitHub profile', url: 'https://github.com/Uma1r-Haf1z' },
  },
  {
    id: 'coursework', when: 'Also', kind: 'Coursework', title: 'Bookstore & Recipes', art: 'stack',
    role: 'Full-stack and database projects',
    text: 'An online bookstore in Node.js and MySQL, and a recipe database built with a team in Flask. Both taught me to respect foreign keys.',
  },
]

/** The longer introduction, opened from the About card at #/about/umair. */
export const story = {
  title: ['Hi, I’m Umair.', 'Professional bug creator.'] as [string, string],
  intro:
    'I’m a computer science student who likes turning random ideas into actual software, preferably before the deadline starts looking personal. My degree is in AI and machine learning. My habit is building things to find out how they work.',
  loop: {
    title: 'How I learn',
    text: 'I don’t believe in learning everything first and building later. Nothing teaches you a framework faster than an error message at 2 AM.',
    steps: ['Learn something', 'Build something', 'Break something', 'Understand why', 'Fix it properly'],
  },
  now: {
    title: 'What I’m working on',
    text: 'My final-year project is CogniStream, a lecture player built with two teammates that notices confusion and explains the last 30 seconds again. Alongside it I extend open-source tools: reading someone else’s code, finding what is missing, and adding it with credit.',
  },
  improving: {
    title: 'Currently improving',
    note: 'My own ratings. Progress bars are completely scientifically accurate. Trust me.',
    /** 0..1, from the bars on Umair’s GitHub profile. */
    levels: [
      { label: 'Backend development', level: 0.8 },
      { label: 'Machine learning', level: 0.7 },
      { label: 'Database engineering', level: 0.7 },
      { label: 'System design', level: 0.6 },
      { label: 'Data structures & algorithms', level: 0.55 },
      { label: 'Cloud & DevOps', level: 0.45 },
    ],
  },
  study: {
    title: 'What I study',
    text: 'B.E. in Computer Science (AI & ML) at Anjuman Institute of Technology and Management, Bhatkal. Expected 2027.',
    subjects: ['Data structures & algorithms', 'Machine learning', 'Object-oriented programming', 'Database systems', 'Computer networks'],
  },
  goal: {
    title: 'Where I’m heading',
    quote: 'Build things that are useful, scalable and actually worth maintaining.',
    text: 'I want to become an engineer who can build complete, practical systems, not just code that passes a college practical.',
  },
  habits: {
    title: 'A few things about me',
    list: [
      'I like understanding why something works, not just that it works.',
      'I don’t mind debugging, after the initial 15 minutes of denial.',
      'I would rather be genuinely good at development than collect technologies like Pokémon.',
      'I think the best project is the one you actually finish.',
    ],
  },
  open: 'I’m always up for a good project, a new idea, or learning from other developers.',
}

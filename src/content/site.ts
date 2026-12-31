export const site = {
  name: 'Umair Hafiz',
  title: 'AI/ML engineer and developer',
  headline: ['Umair Hafiz —', 'turning curious ideas', 'into working software.'],
  statement: 'I build computer vision, backend systems and AI tools that people can actually use.',
  badge: { title: 'CogniStream', detail: 'Final-year project', note: 'Pauses a lecture when\nyou look confused' },
  status: 'Open to opportunities',
  location: 'Bhatkal, India',
  timeZone: 'Asia/Kolkata',
  email: 'uh21505@gmail.com',
  links: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/umair-hafiz-5639a72b9/' },
    { label: 'GitHub', url: 'https://github.com/Uma1r-Haf1z' },
  ],
  about: {
    heading: ['I don’t just study AI —', 'I build things with it.'],
    lead: 'I’m Umair, a computer science student specialising in AI and machine learning. I like turning random ideas into actual software, preferably before the deadline starts looking personal.',
    text: 'I learn by building: get an idea running, break it, understand why, then fix it properly. Right now that means computer vision that runs in the browser, backends that explain their mistakes, and tools that leave the final decision to a person.',
    action: 'Read my story',
    facts: [
      { value: '2027', label: 'Graduating' },
      { value: '7', label: 'Public repos' },
      { value: '10', label: 'Projects here' },
      { value: '3 AM', label: 'Best debugging' },
    ],
    listLabel: 'Interested in',
    list: 'Computer vision, deep learning, natural language processing, backend engineering, databases, cloud-based AI',
  },
  /** Said by the figure in the entrance hall when a visitor arrives, and when tickled. */
  figure: { hello: ['Hey, I’m Umair!'], tickled: ['haha', 'stop it!', 'that tickles', 'hehe', 'not the laptop!'] },
  finale: {
    text: 'You found the last bug on this site. It’s me. Umair would love to hear from you.',
    copy: 'Copy email',
    action: 'Say hello',
    subject: 'Hello from your portfolio',
  },
  contact: {
    heading: ['Have an idea', 'worth building?'],
    body: 'An internship, a project, or a problem that needs a stubborn debugger. Tell me about it.',
  },
  seo: {
    title: 'Umair Hafiz — AI/ML engineer and developer',
    description: 'Umair Hafiz builds computer vision, backend systems and AI tools. Computer science student (AI & ML) in Bhatkal, India.',
  },
} as const

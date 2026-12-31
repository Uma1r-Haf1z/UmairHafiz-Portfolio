export type Block = { h: string } | { p: string } | { list: string[] } | { quote: string } | { code: string }
export type Note = { slug: string; title: string; project: string; workSlug: string; minutes: number; summary: string; body: Block[] }

export const notes: Note[] = [
  {
    slug: 'why-0-72', title: 'Why the lecture pauses at 0.72', project: 'CogniStream', workSlug: 'cognistream', minutes: 2,
    summary: 'A fixed threshold only works when everybody’s face is measured on their own scale.',
    body: [
      { p: 'CogniStream boils a face down to one number, the Cognitive Load Score. When its three-second average goes above 0.72, the lecture pauses and offers help. The number looks precise. Making it mean the same thing for everyone was the hard part.' },
      { h: 'One scale does not fit all faces' },
      { p: 'The score is built mainly from two movements: the brow lowering and the eyelids tightening. In testing, a fixed scale put 0.72 out of reach for some faces and made it far too easy for others. A strong frown on one person barely registers on another.' },
      { p: 'So the first few seconds of a session are a calibration. You relax for three seconds, then frown as if you were confused for three more. That frown becomes your full scale.' },
      { quote: '0.72 means 72% of your own frown, not of an average one.' },
      { h: 'The details that made it usable' },
      { list: ['A frown that is too weak keeps the default scale, so the player does not become jumpy.', 'A 1.5-second grace period stops the calibration frown from triggering help.', 'The score uses a three-second average, so a single odd frame cannot pause the video.', 'All of it runs in the browser. No video frame leaves the computer.'] },
      { h: 'What it is not' },
      { p: 'It is an experimental estimate from facial cues. We have not validated it against labelled confusion data in a participant study, and the project says so. A number that looks exact deserves an honest label.' },
    ],
  },
  {
    slug: 'nearest-date-first', title: 'The nearest date goes first', project: 'Daybatch', workSlug: 'daybatch', minutes: 2,
    summary: 'What a small kitchen taught me about retries, stale tabs and rules that live in one place.',
    body: [
      { p: 'Every kitchen knows the rule: use the oldest stock first. Daybatch follows a slightly better one. It takes the batch with the nearest use-by date, whenever it arrived, and never uses an expired batch for prep.' },
      { h: 'Keep the rules in one room' },
      { p: 'Batches, costs, planning and insights live in a core folder with no browser or server code in it. The server and the interface both ask the core. If a rule changes, it changes once, and it can be tested without opening a page.' },
      { h: 'A busy service will double-tap everything' },
      { p: 'People press Save twice. Tablets lose signal. Someone leaves yesterday’s tab open. Each entry therefore carries a unique ID and the version it was based on:' },
      { list: ['A repeated save with the same ID counts once.', 'A save based on an old version is refused instead of overwriting newer records.'] },
      { h: 'Closing has to mean closed' },
      { p: 'At the end of the day every portion must be marked as sold or binned. After that the records are locked. It is a little strict, and it is the reason the weekly waste figures can be trusted.' },
      { p: 'The stock engine began as Shelfday by ZephyrusZorro. Reading someone else’s well-tested code, then building a server and interface around it, taught me more than starting from an empty folder.' },
    ],
  },
  {
    slug: 'honest-imports', title: 'An importer that admits it is guessing', project: 'Faultline', workSlug: 'faultline', minutes: 2,
    summary: 'Adding CSV import to a causal model, and deciding what to do with data that is not there.',
    body: [
      { p: 'Faultline looks at 14 connected signals from a data centre and works out which one failed first. It came with practice incidents built in. I wanted people to bring their own readings, so I added CSV import.' },
      { h: 'Real files are never complete' },
      { p: 'A model that expects 14 signals will rarely be given 14 columns. Refusing the file would be safe and useless. Filling the gaps in silence would be convenient and wrong.' },
      { list: ['Missing signals are estimated from the ones they depend on, and the page lists which ones.', 'Short gaps repeat the last reading.', 'A column with more than 20% of its values missing is refused.', 'Columns it does not recognise are ignored, and listed too.'] },
      { h: 'Know where the model stops' },
      { p: 'Faultline was calibrated on simulated data. Readings far outside that range make it less reliable, and it may blame a symptom instead of the cause. The import warns you when that happens.' },
      { quote: 'Treat its answer as a lead to check, not a verdict.' },
      { p: 'The causal engine, simulator and interface are the work of Faris Ruknuddin and ZephyrusZorro on PARALLAX. The importer is my part, and most of the effort went into the warnings.' },
    ],
  },
]

export type FlowNode = { id: string; label: string; col: number; row: number }
export type Flow = { nodes: FlowNode[]; links: [string, string][]; note: string }
export type Work = {
  slug: string
  /** Split so the second line can be set in the softer tone. */
  title: [string, string]
  category: string; role: string; summary: string; stack: string[]
  architecture: string; overview: string; challenge: string; solution: string
  built: string[]; credit?: string; link?: { label: string; url: string }
  flow: Flow; featured: boolean
}

/** A straight left-to-right pipeline. */
const line = (labels: string[], note: string): Flow => ({
  nodes: labels.map((label, i) => ({ id: `n${i}`, label, col: i, row: 0 })),
  links: labels.slice(1).map((_, i) => [`n${i}`, `n${i + 1}`]),
  note,
})
const gh = (repo: string) => ({ label: 'View on GitHub', url: `https://github.com/Uma1r-Haf1z/${repo}` })

export const work: Work[] = [
  {
    slug: 'cognistream', featured: true, title: ['CogniStream', 'Attention-aware lectures'],
    category: 'AI / E-learning', role: 'Final-year project, team of three',
    summary: 'A lecture player that sees confusion through the webcam, pauses, and explains the last 30 seconds.',
    stack: ['Python', 'FastAPI', 'React', 'MediaPipe', 'Gemini', 'SQLite'],
    architecture: 'In-browser vision + FastAPI + Gemini',
    overview: 'CogniStream reads brow lowering, lid tightening and blink rate in the browser and turns them into one Cognitive Load Score. When a student stays confused, the lecture stops and helps.',
    challenge: 'A teacher can see a confused face and explain again; a recorded video cannot. Reading a face through a webcam also raises a fair question about privacy, and every face frowns differently.',
    solution: 'All video processing happens in a Web Worker on the student’s computer, so no frame leaves it. A short two-step calibration sets each person’s own scale. When the three-second average passes 0.72, the server takes the last 30 seconds of transcript and asks Gemini for an analogy and a check question.',
    built: ['Face tracking in the browser with 478 landmarks', 'Personal calibration in about six seconds', 'Explanations grounded in the lecture transcript', 'Works offline with labelled fallbacks', 'Class heat map showing where students struggled', 'Accounts with separate teacher and student access'],
    credit: 'Built with two teammates at AITM Bhatkal. The score is an experimental estimate and has not been validated in a participant study.',
    flow: {
      nodes: [
        { id: 'cam', label: 'Webcam', col: 0, row: 0 }, { id: 'face', label: 'Face landmarks', col: 1, row: 0 },
        { id: 'cls', label: 'Load score', col: 2, row: 0 }, { id: 'pause', label: 'Pause lecture', col: 3, row: 0 },
        { id: 'text', label: 'Last 30 s of transcript', col: 3, row: 1 }, { id: 'llm', label: 'Gemini', col: 4, row: 1 },
        { id: 'card', label: 'Analogy + question', col: 5, row: 0 },
      ],
      links: [['cam', 'face'], ['face', 'cls'], ['cls', 'pause'], ['pause', 'text'], ['text', 'llm'], ['llm', 'card']],
      note: 'Everything up to the pause runs on the student’s own computer. Only transcript text reaches the server.',
    },
  },
  {
    slug: 'daybatch', featured: true, title: ['Daybatch', 'Kitchen stock & waste'],
    category: 'Full-stack / Food', role: 'Developer',
    summary: 'Stock, prep and closing for small cafés, with the cost of waste in plain sight.',
    stack: ['TypeScript', 'React', 'Node.js', 'SQLite', 'Docker'],
    architecture: 'React + framework-free Node + SQLite',
    overview: 'Daybatch records what arrives, what gets cooked, what sells and what goes in the bin. It uses the batch closest to its use-by date first and tells the kitchen what to prep and order.',
    challenge: 'Small kitchens lose money in ways nobody writes down. Any tool for them has to survive a busy service: double taps, stale tabs and a day that must be closed properly.',
    solution: 'The kitchen rules live in one core with no browser or server code, so they are easy to test. Every entry has its own ID and the version it was based on: a retried save counts once, and an old tab cannot overwrite newer records.',
    built: ['Prep list from the last four matching weekdays', 'Batches due soon, with dishes that would use them', 'Order list that refills to each minimum', 'Day closing that locks its records', 'Eight weeks of waste by item and reason', 'JSON backup and CSV export'],
    credit: 'Based on Shelfday by ZephyrusZorro (MIT). The stock engine and many of its tests come from there. The accounts, server, editing, use-first list, insights and interface are new.',
    link: gh('daybatch'),
    flow: {
      nodes: [
        { id: 'in', label: 'Deliveries', col: 0, row: 0 }, { id: 'sales', label: 'Sales', col: 0, row: 1 },
        { id: 'batch', label: 'Batches by date', col: 1, row: 0 }, { id: 'plan', label: 'Day plan', col: 2, row: 0 },
        { id: 'prep', label: 'Prep list', col: 3, row: 0 }, { id: 'order', label: 'Order list', col: 3, row: 1 },
        { id: 'close', label: 'Closing', col: 4, row: 0 }, { id: 'waste', label: 'Waste insights', col: 5, row: 0 },
      ],
      links: [['in', 'batch'], ['sales', 'plan'], ['batch', 'plan'], ['plan', 'prep'], ['plan', 'order'], ['prep', 'close'], ['close', 'waste']],
      note: 'The same rules run for the plan, the closing and the weekly insights.',
    },
  },
  {
    slug: 'faultline', featured: true, title: ['Faultline', 'Root cause finder'],
    category: 'AI / Operations', role: 'Contributor, CSV import',
    summary: 'Finds what started a chain of failures, and tests a fix before you try it.',
    stack: ['Python', 'FastAPI', 'TypeScript', 'React', 'Docker', 'Ollama'],
    architecture: 'Causal model + simulator + React console',
    overview: 'When a data centre slows down, dozens of readings go wrong together. Faultline models how 14 signals affect each other and works back to the one that moved first.',
    challenge: 'The original could only analyse its own built-in incidents. Real readings arrive as messy files: missing columns, gaps, odd names, and values the model was never calibrated for.',
    solution: 'I added CSV import. It matches columns by name or label, fills short gaps, estimates missing signals from the ones they depend on, and says so. When readings fall far outside the calibrated range it warns that the answer may be wrong.',
    built: ['CSV import with a working template', 'Missing signals estimated and listed', 'Columns with too many gaps refused', 'Clear warnings outside the calibrated range'],
    credit: 'Based on PARALLAX by Faris Ruknuddin and ZephyrusZorro, used with permission. The causal engine, agents, simulator and interface are their work. CSV import is new.',
    link: gh('faultline'),
    flow: line(['CSV readings', 'Column matching', 'Causal model', 'Ranked causes', 'What-if simulation', 'Approved fix'], 'Fixes run against a simulator. Nothing here controls real equipment.'),
  },
  {
    slug: 'papercheck', featured: true, title: ['Papercheck', 'Document cross-checks'],
    category: 'Computer vision / Identity', role: 'Contributor, access and reliability',
    summary: 'Checks whether a set of identity documents agree with each other, and explains why.',
    stack: ['Python', 'FastAPI', 'OpenCV', 'OCR', 'TypeScript', 'Docker'],
    architecture: 'OCR + forensics + explainable score',
    overview: 'One forged document can look fine on its own. Papercheck reads each document, compares the whole set, and gives a risk score where every point has a reason. A person always makes the final decision.',
    challenge: 'Identity documents are sensitive. The original had no sign-in, so anyone who could reach the address could open every case.',
    solution: 'I added an access key that every case, image and report requires, with a 15-minute lock after five wrong tries. I also tightened which websites may call the API and fixed a crash when two copies start together.',
    built: ['Access key for cases, images and reports', 'Lockout after repeated wrong tries', 'Stricter cross-site rules for the API', 'Fix for a crash on simultaneous start', 'A system test that runs by itself'],
    credit: 'Based on case-vault by ZephyrusZorro, Aysha Daniya, Aysha Amal and Mohammed Jawwad, used with permission. The document checks, scoring and interface are their work.',
    link: gh('papercheck'),
    flow: line(['Documents', 'Text recognition', 'Edit detection', 'Cross-check', 'Reasoned score', 'Human decision'], 'Results are advisory. The score lists what raised or lowered it.'),
  },
  {
    slug: 'benchmate', featured: false, title: ['Benchmate', 'Electronics lab partner'],
    category: 'Computer vision / Learning', role: 'Contributor, circuit calculator',
    summary: 'Point at a part and ask what it is, or work out the right resistor without a camera at all.',
    stack: ['Python', 'Streamlit', 'OpenCV', 'YOLO', 'Ollama'],
    architecture: 'Vision + manual search + calculator',
    overview: 'Benchmate watches an electronics bench through a webcam, works out which part you are pointing at, and answers from the lab manual with the page it used.',
    challenge: 'The camera features need setup, models and good light. A beginner with one LED and a battery needs an answer sooner than that.',
    solution: 'I added a calculator that needs no camera, model or internet. It gives resistor values you can actually buy, with a safe power rating, in the app or from the command line.',
    built: ['LED resistor, voltage divider and capacitor timing', 'Values rounded to parts you can buy', 'Safe power rating with each answer', 'Command-line version'],
    credit: 'Based on LabLens by Faris Ruknuddin and ZephyrusZorro, used with permission. The camera, voice, manual search and guided builds are their work.',
    link: gh('benchmate'),
    flow: line(['Your question', 'Circuit formula', 'Buyable value', 'Power check', 'Answer'], 'The calculator path works fully offline.'),
  },
  {
    slug: 'deskhand', featured: false, title: ['Deskhand', 'IT support desk'],
    category: 'AI / Automation', role: 'Contributor, deadlines and past fixes',
    summary: 'Drafts answers from your own procedures and leaves the decision to a person.',
    stack: ['Python', 'FastAPI', 'JavaScript', 'n8n', 'Ollama', 'Docker'],
    architecture: 'Queue + local AI agents + human approval',
    overview: 'Employees describe a problem. Three local AI agents classify it, draft a reply from written procedures and check it. An operator reads the evidence and approves. Nothing is sent without that approval.',
    challenge: 'A queue without deadlines treats a printer jam and an outage the same way, and teams keep solving problems they have already solved.',
    solution: 'I added a deadline for each priority with an overdue filter, and similar solved requests beside each new one, including the note that says what fixed them.',
    built: ['Deadlines by priority with time left', 'Overdue filter in the inbox', 'Similar solved requests with their fix'],
    credit: 'Based on RelayDesk by ZephyrusZorro (MIT). The workflow, queue, search and interface come from there. Deadlines and past fixes are new.',
    link: gh('deskhand'),
    flow: line(['Request', 'Classify', 'Draft reply', 'Check evidence', 'Operator approval', 'Sent'], 'The models run locally through Ollama.'),
  },
  {
    slug: 'recipe-database', featured: false, title: ['Recipe Database', 'Management system'],
    category: 'Full-stack / Coursework', role: 'Team project',
    summary: 'A team-built web app for storing, managing and finding recipes.',
    stack: ['Python', 'Flask', 'SQLAlchemy', 'MySQL', 'Flask-Migrate'],
    architecture: 'Flask + SQLAlchemy + MySQL',
    overview: 'A recipe manager with sign-in, a relational database and server-rendered pages, built as a team.',
    challenge: 'It started as “let’s just make a simple database” and quickly met foreign keys, migrations and import errors.',
    solution: 'We split the backend into modules, modelled the relationships properly, and used migrations so everyone’s database stayed in step.',
    built: ['Sign-in and accounts', 'Relational recipe model', 'Database migrations', 'Server-rendered templates'],
    flow: line(['Browser', 'Flask routes', 'SQLAlchemy models', 'MySQL'], 'Migrations keep every copy of the database in step.'),
  },
  {
    slug: 'online-bookstore', featured: false, title: ['Online Bookstore', 'Management system'],
    category: 'Full-stack / Coursework', role: 'Developer',
    summary: 'Orders, carts and stock for an online bookstore.',
    stack: ['Node.js', 'JavaScript', 'MySQL', 'REST APIs'],
    architecture: 'Node.js + REST + MySQL',
    overview: 'A full-stack project for running an online bookstore, from the cart to the order tables.',
    challenge: 'A cart looks simple until an order has to agree with the stock and the customer’s history.',
    solution: 'A REST-style backend separates books, carts and orders, each backed by its own database model.',
    built: ['Order and cart management', 'REST-style backend', 'Relational database models'],
    flow: line(['Storefront', 'REST API', 'Cart & orders', 'MySQL'], 'Orders and stock share one database.'),
  },
  {
    slug: 'grade-predictor', featured: false, title: ['Grade Predictor', 'Student results model'],
    category: 'Machine learning', role: 'Developer',
    summary: 'Predicts student grades from past academic data.',
    stack: ['Python', 'Scikit-learn', 'PCA', 'Matplotlib', 'Flask'],
    architecture: 'Scikit-learn + Flask',
    overview: 'A machine learning project that reduces academic records with PCA, predicts a grade, and shows the result in a small web app.',
    challenge: 'Academic records have many related columns, which makes a model harder to train and to explain.',
    solution: 'PCA reduces the records to fewer components before training, and plots show how the data is spread.',
    built: ['Dimension reduction with PCA', 'Prediction with Scikit-learn', 'Charts with Matplotlib', 'Flask web interface'],
    flow: line(['Records', 'Cleaning', 'PCA', 'Model', 'Predicted grade'], 'A learning project, not a tool for real grading.'),
  },
  {
    slug: 'weather-dashboard', featured: false, title: ['Weather Dashboard', 'Live forecasts'],
    category: 'Web app', role: 'Developer',
    summary: 'Live weather and forecasts, with your search history saved.',
    stack: ['Python', 'Flask', 'JavaScript', 'MySQL'],
    architecture: 'Flask + weather API + MySQL',
    overview: 'A dashboard that fetches live weather from an API, shows the forecast and remembers what you searched for.',
    challenge: 'The page depends on someone else’s API, so it has to handle waiting and missing answers.',
    solution: 'Flask makes the API calls and stores each search in MySQL, while JavaScript updates the page.',
    built: ['Live weather from an API', 'Forecast view', 'Saved search history'],
    flow: line(['Search', 'Flask', 'Weather API', 'Forecast'], 'Each search is also saved to MySQL.'),
  },
]
export const featuredWork = work.filter((w) => w.featured)
export const moreWork = work.filter((w) => !w.featured)
export const workUsing = (skill: string) => work.filter((w) => w.stack.includes(skill))

export type SkillGroup = { id: string; title: string; blurb: string; skills: string[] }

/** Order matters: the clusters stand along the hall in this order. */
export const skillGroups: SkillGroup[] = [
  {
    id: 'ai', title: 'AI & computer vision',
    blurb: 'Models that see, score and explain: face landmarks, document checks, and the maths underneath them.',
    skills: ['Python', 'TensorFlow', 'Scikit-learn', 'OpenCV', 'MediaPipe', 'Pandas', 'PCA', 'Ollama', 'Gemini', 'OCR'],
  },
  {
    id: 'backend', title: 'Backend & APIs',
    blurb: 'Services with clear rules, honest errors and tests, so the interface never has to guess.',
    skills: ['Node.js', 'FastAPI', 'Flask', 'REST APIs', 'SQLAlchemy', 'n8n', 'Java', 'C'],
  },
  {
    id: 'data', title: 'Databases',
    blurb: 'Schemas that match the real problem, from a kitchen’s stock to a student’s sessions.',
    skills: ['SQL', 'MySQL', 'MongoDB', 'SQLite', 'Flask-Migrate'],
  },
  {
    id: 'web', title: 'Web interfaces',
    blurb: 'Interfaces that explain what the system is doing and let a person stay in charge.',
    skills: ['TypeScript', 'JavaScript', 'React', 'Vite', 'HTML', 'CSS', 'Streamlit', 'Three.js'],
  },
  {
    id: 'tools', title: 'Tools & cloud',
    blurb: 'The plumbing that takes a project off my laptop and onto someone else’s.',
    skills: ['Git', 'GitHub', 'Docker', 'AWS', 'Jupyter', 'Tableau', 'Vercel'],
  },
]
export const allSkills = skillGroups.flatMap((g) => g.skills.map((label) => ({ label, group: g.id })))

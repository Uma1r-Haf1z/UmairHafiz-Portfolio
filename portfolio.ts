import emoji from "react-easy-emoji";
import {
  EducationType,
  ExperienceType,
  FeedbackType,
  ProjectType,
  SkillsSectionType,
  SkillBarsType,
  SEODataType,
  SocialLinksType,
  GreetingsType,
} from "./types/sections";

export const greetings: GreetingsType = {
  name: "Umair Hafiz",
  title: "Hi, I'm Umair",
  description:
    "I'm a passionate Computer Science student and aspiring Full Stack Developer with hands-on experience in web development, backend systems, databases, and machine learning. I enjoy building web applications using Python, Flask, Node.js, JavaScript, and working with databases like MySQL and MongoDB. I'm a self-motivated learner who loves turning ideas into real software — always curious, always building.",
  resumeLink: "/Umair_Hafiz_Resume.pdf",
};

export const openSource = {
  githubUserName: "Uma1r-Haf1z",
};

export const contact = {};

export const socialLinks: SocialLinksType = {
  email: "mailto:uh21505@gmail.com",
  linkedin: "https://www.linkedin.com/in/umair-hafiz-5639a72b9/",
  github: "https://github.com/Uma1r-Haf1z",
  // instagram: "https://www.instagram.com/",
  // facebook: 'https://www.facebook.com/',
  // twitter: 'https://twitter.com/',
};

export const skillsSection: SkillsSectionType = {
  title: "What I do",
  subTitle: "CURIOUS CS STUDENT & DEVELOPER WHO LOVES BUILDING WITH EVERY TECH STACK",
  data: [
    {
      title: "Full Stack Development",
      lottieAnimationFile: "/lottie/skills/fullstack.json", // Path of Lottie Animation JSON File
      skills: [
        emoji("⚡ Building web applications & backend systems with Flask and Node.js"),
        emoji("⚡ Designing and working with databases like MySQL & MongoDB"),
        emoji("⚡ Building and integrating RESTful APIs for seamless data flow"),
      ],
      softwareSkills: [
        {
          skillName: "Python",
          iconifyTag: "logos:python",
        },
        {
          skillName: "JavaScript",
          iconifyTag: "logos:javascript",
        },
        {
          skillName: "Flask",
          iconifyTag: "simple-icons:flask",
        },
        {
          skillName: "Node.js",
          iconifyTag: "logos:nodejs-icon",
        },
        {
          skillName: "HTML5",
          iconifyTag: "vscode-icons:file-type-html",
        },
        {
          skillName: "CSS3",
          iconifyTag: "vscode-icons:file-type-css",
        },
        {
          skillName: "MySQL",
          iconifyTag: "logos:mysql",
        },
        {
          skillName: "MongoDB",
          iconifyTag: "logos:mongodb-icon",
        },
        {
          skillName: "Git",
          iconifyTag: "logos:git-icon",
        },
        {
          skillName: "Github",
          iconifyTag: "akar-icons:github-fill",
        },
      ],
    },
  ],
};

export const SkillBars: SkillBarsType[] = [
  {
    Stack: "Backend Development",
    progressPercentage: "80",
  },
  {
    Stack: "Frontend/Design",
    progressPercentage: "70",
  },
  {
    Stack: "Database Management",
    progressPercentage: "75",
  },
  {
    Stack: "Programming",
    progressPercentage: "85",
  },
];

export const educationInfo: EducationType[] = [
  {
    schoolName: "Anjuman Institute of Technology and Management",
    subHeader: "B.E. in Computer Science(AI & ML)",
    duration: "Currently Enrolled",
    desc: "Studying Computer Science with a focus on software development, databases, machine learning, and data analysis.",
    grade: "",
    descBullets: [
      "Built full-stack projects using Node.js, Flask, MySQL, and MongoDB",
      "Explored Machine Learning, PCA, and data-driven systems",
    ],
  },
];

export const experience: ExperienceType[] = [
  {
    role: "CS Student & Developer",
    company: "Personal & Academic Projects",
    companyLogo: "/img/icons/common/github.svg",
    date: "2024 - Present",
    desc: "Building web applications and backend systems as part of academic coursework and personal projects. Designed and developed an Online Bookstore Management System with Node.js, JavaScript, MySQL, and REST-style architecture featuring order & cart management and robust database models.",
  },
];

export const projects: ProjectType[] = [
  {
    name: "Online Bookstore Management System",
    desc: "A full-stack project focused on managing an online bookstore with Node.js, JavaScript, MySQL, REST-style backend architecture, order & cart management, and database models.",
    github: "https://github.com/Uma1r-Haf1z",
  },
  {
    name: "Weather Dashboard App",
    desc: "A dynamic weather dashboard built with Flask and JavaScript that fetches real-time weather data from an API, displays forecasts, and stores search history in a MySQL database.",
    github: "https://github.com/Uma1r-Haf1z",
  },
  {
    name: "Task Manager REST API",
    desc: "A RESTful API built with Node.js and Express for managing tasks and projects. Features JWT authentication, CRUD operations, and MongoDB for data persistence.",
    github: "https://github.com/Uma1r-Haf1z",
  },
  {
    name: "Student Grade Predictor",
    desc: "A machine learning project using Python, Scikit-learn, and PCA to predict student grades based on historical academic data. Includes data visualization with Matplotlib and a Flask web interface.",
    github: "https://github.com/Uma1r-Haf1z",
  },
  {
    name: "Real-Time Chat Application",
    desc: "A real-time messaging app built with Node.js, Socket.IO, and MongoDB. Features private & group chats, online status indicators, and message persistence.",
    github: "https://github.com/Uma1r-Haf1z",
  },
  {
    name: "Umair Hafiz Portfolio",
    desc: "My personal developer portfolio built with React.js and Next.js to showcase my skills, projects, and experience as a software developer.",
    github: "https://github.com/Uma1r-Haf1z/UmairHafiz-Portfolio",
  },
];

export const feedbacks: FeedbackType[] = [];

// See object prototype on /types/section.ts page
export const seoData: SEODataType = {
  title: "Umair Hafiz",
  description: greetings.description,
  author: "Umair Hafiz",
  image: "https://avatars.githubusercontent.com/u/318224131?v=4",
  url: "https://github.com/Uma1r-Haf1z",
  keywords: [
    "Umair",
    "Umair Hafiz",
    "@Uma1r-Haf1z",
    "Uma1r-Haf1z",
    "Portfolio",
    "Umair Portfolio",
    "Umair Hafiz Portfolio",
  ],
};

/* projects.js — one list of projects, jobs and skills. The bar, the grid of skills, search, the terminal and htop all
   read it, so a new project is added here once.
     at      the project's place on the home page
     topics  other words that should find it in search. They aren't shown anywhere
     report  its write-up as a PDF, when there is one
     used    where a skill was used, as the keys below */
(function () {
'use strict';

var projects = [
  { key: 'road', id: 'ontario-drive-test-map', name: 'Ontario Drive Test Map', short: 'Drive test map', at: 'road-tests', year: 2026,
    line: 'The routes used in Ontario road tests',
    topics: 'data science machine learning statistics computer vision video maps driving', live: 'https://ontariodrivetestmap.fyi', code: 'https://github.com/zaidahmad16/OntarioDriveTestMap', report: 'odtm-project-report.pdf' },
  { key: 'loan', id: 'loan-default-bayesian-network', name: 'Loan Default Network', short: 'Loan network', at: 'loans', year: 2026,
    line: 'Predicts which loans won\u2019t be paid back, and says why',
    topics: 'data science machine learning ai credit risk probability bank finance', code: 'https://github.com/zaidahmad16/comp3106-loan-default-bayesian-network', report: 'loan-default-bayesian-network-report.pdf' },
  { key: 'course', id: 'carleton-course-map', name: 'Carleton Course Map', short: 'Course map', at: 'courses', year: 2026,
    line: 'Every course at Carleton and what comes before it',
    topics: 'data web app graph prerequisites students university planning', live: 'https://carletoncoursemap.ca', code: 'https://github.com/zaidahmad16/CarletonCourseMap' },
  { key: 'packet', id: 'rpi-packet-analyzer', name: 'Packet Analyzer', short: 'Packet analyzer', at: 'packet-analyzer', year: 2026,
    line: 'Finds unusual traffic on my home network',
    topics: 'data science machine learning anomaly detection security networking raspberry pi', code: 'https://github.com/zaidahmad16/rpi-packet-analyzer' },
  { key: 'media', id: 'home-media-server', name: 'Home Media Server', short: 'Media server', at: 'media-server', year: 2026,
    line: 'An old laptop that runs a private Netflix',
    topics: 'infrastructure devops self hosting security networking homelab' },
  { key: 'pet', id: 'esp32-tamagotchi', name: 'ESP32 Tamagotchi', short: 'Tamagotchi', at: 'smaller', year: 2026,
    line: 'A pet dragon that lives on a bare circuit board',
    topics: 'hardware embedded microcontroller game pixel art', code: 'https://github.com/zaidahmad16/esp32-tamagotchi' },
  { key: 'ds', id: 'nintendo-ds', name: 'Nintendo DS Business Card', short: 'DS business card', at: 'smaller', year: 2025,
    line: 'A business card that runs on a Nintendo DS',
    topics: 'hardware embedded game console sorting pixel art', code: 'https://github.com/zaidahmad16/DS_Business_Card' },
  { key: 'ghost', id: 'c-simulation', name: 'Ghost Hunting Simulation', short: 'Ghost simulation', at: 'smaller', year: 2025,
    line: 'A C program where hunters search a haunted house',
    topics: 'threads concurrency systems programming game', code: 'https://github.com/zaidahmad16/COMP2401-Final-Project' }
];

var jobs = [
  { key: 'ircc', id: 'ircc', name: 'Business Analyst', at: 'Immigration, Refugees and Citizenship Canada', short: 'IRCC', from: '2026-06-01', to: '2026-08-31' },
  { key: 'ccss', id: 'ccss', name: 'Software Developer', at: 'Carleton Computer Science Society', short: 'CCSS', from: '2026-05-01', to: '2026-08-31' },
  { key: 'hack', id: 'cuhacking', name: 'Logistics Lead', at: 'cuHacking', short: 'cuHacking', from: '2025-09-01', to: '2026-07-15' },
  { key: 'school', id: 'carleton', name: 'B.Sc. Computer Science', at: 'Carleton University', short: 'Carleton', from: '2024-09-01', to: '2029-05-01' }
];

var skills = [
  { group: 'Data and machine learning', topics: 'data science ai', list: [
    ['Python', 'road loan course packet pet'], ['SQL', 'road course'], ['Statistics', 'road loan school'], ['pandas', 'loan'], ['NumPy', 'loan'], ['scikit-learn', 'loan packet'], ['Bayesian networks', 'loan'],
    ['Clustering', 'road'], ['Cross-validation', 'road loan'], ['PostgreSQL', 'road course'], ['SQLite', 'road'], ['Web scraping', 'road course'], ['Text recognition', 'road'], ['Excel', 'ircc']] },
  { group: 'Infrastructure', topics: 'devops networking security', list: [
    ['Linux', 'packet media ghost'], ['Docker', 'course media'], ['Kubernetes', 'packet'], ['AWS', 'packet'], ['Prometheus and Grafana', 'packet'], ['WireGuard and firewalls', 'media'],
    ['systemd', 'packet media'], ['Cloudflare', 'road course'], ['Railway', 'road course'], ['GitHub Actions', 'course ccss'], ['Azure DevOps', 'ircc']] },
  { group: 'Building', topics: 'software web development', list: [
    ['FastAPI', 'road course'], ['React', 'road course ccss'], ['Next.js', 'course'], ['TypeScript', 'ccss'], ['JavaScript', 'road course packet pet'], ['C', 'packet ds ghost'],
    ['Leaflet', 'road'], ['React Flow', 'course ccss'], ['d3-force', 'ccss'], ['Git and GitHub', 'road loan course packet ccss'], ['Vitest', 'ccss'], ['Requirements', 'ircc']] }
];

window.Site = { projects: projects, jobs: jobs, skills: skills };
}());

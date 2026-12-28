/* projects.js — one list of projects, jobs and skills. The bar, the grid of skills, search, the terminal and htop all
   read it, so a new project is added here once.
     at      the project's place on the home page
     report  its write-up as a PDF, when there is one
     used    where a skill was used, as the keys below */
(function () {
'use strict';

var projects = [
  { key: 'road', id: 'ontario-drive-test-map', name: 'Ontario Drive Test Map', short: 'Drive test map', at: 'road-tests', year: 2026,
    line: 'The real routes used in Ontario road tests', live: 'https://ontariodrivetestmap.fyi', code: 'https://github.com/zaidahmad16/OntarioDriveTestMap', report: 'odtm-project-report.pdf' },
  { key: 'loan', id: 'loan-default-bayesian-network', name: 'Loan Default Network', short: 'Loan network', at: 'loans', year: 2026,
    line: 'Predicts which loans won\u2019t be paid back, and says why', code: 'https://github.com/zaidahmad16/comp3106-loan-default-bayesian-network', report: 'loan-default-bayesian-network-report.pdf' },
  { key: 'course', id: 'carleton-course-map', name: 'Carleton Course Map', short: 'Course map', at: 'courses', year: 2026,
    line: 'Every course at Carleton and what comes before it', live: 'https://carletoncoursemap.ca', code: 'https://github.com/zaidahmad16/CarletonCourseMap' },
  { key: 'packet', id: 'rpi-packet-analyzer', name: 'Packet Analyzer', short: 'Packet analyzer', at: 'packet-analyzer', year: 2026,
    line: 'Watched my home network and learned to spot attacks', code: 'https://github.com/zaidahmad16/rpi-packet-analyzer' },
  { key: 'media', id: 'home-media-server', name: 'Home Media Server', short: 'Media server', at: 'media-server', year: 2026,
    line: 'An old laptop that runs a private Netflix' },
  { key: 'pet', id: 'esp32-tamagotchi', name: 'ESP32 Tamagotchi', short: 'Tamagotchi', at: 'smaller', year: 2026,
    line: 'A pet dragon that lives on a bare circuit board', code: 'https://github.com/zaidahmad16/esp32-tamagotchi' },
  { key: 'ds', id: 'nintendo-ds', name: 'Nintendo DS Business Card', short: 'DS business card', at: 'smaller', year: 2025,
    line: 'A business card that runs on a Nintendo DS', code: 'https://github.com/zaidahmad16/DS_Business_Card' },
  { key: 'ghost', id: 'c-simulation', name: 'Ghost Hunting Simulation', short: 'Ghost simulation', at: 'smaller', year: 2025,
    line: 'Play the ghost and scare four hunters out of a house', code: 'https://github.com/zaidahmad16/COMP2401-Final-Project' }
];

var jobs = [
  { key: 'ircc', id: 'ircc', name: 'Business Analyst', at: 'Immigration, Refugees and Citizenship Canada', short: 'IRCC', from: '2026-06-01', to: '2026-08-31' },
  { key: 'ccss', id: 'ccss', name: 'Software Developer', at: 'Carleton Computer Science Society', short: 'CCSS', from: '2026-05-01', to: '2026-08-31' },
  { key: 'hack', id: 'cuhacking', name: 'Logistics Lead', at: 'cuHacking', short: 'cuHacking', from: '2025-09-01', to: '2026-07-15' },
  { key: 'school', id: 'carleton', name: 'B.Sc. Computer Science', at: 'Carleton University', short: 'Carleton', from: '2024-09-01', to: '2029-05-01' }
];

var skills = [
  { group: 'Data and machine learning', list: [
    ['Python', 'road loan course packet pet'], ['SQL', 'road course'], ['Statistics', 'road loan school'], ['pandas', 'loan'], ['NumPy', 'loan'], ['scikit-learn', 'loan packet'], ['Bayesian networks', 'loan'],
    ['Clustering', 'road'], ['Cross-validation', 'road loan'], ['PostgreSQL', 'road course'], ['SQLite', 'road'], ['Web scraping', 'road course'], ['Text recognition', 'road'], ['Excel', 'ircc']] },
  { group: 'Infrastructure', list: [
    ['Linux', 'packet media ghost'], ['Docker', 'course media'], ['Kubernetes', 'packet'], ['AWS', 'packet'], ['Prometheus and Grafana', 'packet'], ['WireGuard and firewalls', 'media'],
    ['systemd', 'packet media'], ['Cloudflare', 'road course'], ['Railway', 'road course'], ['GitHub Actions', 'course ccss'], ['Azure DevOps', 'ircc']] },
  { group: 'Building', list: [
    ['FastAPI', 'road course'], ['React', 'road course ccss'], ['Next.js', 'course'], ['TypeScript', 'ccss'], ['JavaScript', 'road course packet pet'], ['C', 'packet ds ghost'],
    ['Leaflet', 'road'], ['React Flow', 'course ccss'], ['d3-force', 'ccss'], ['Git and GitHub', 'road loan course packet ccss'], ['Vitest', 'ccss'], ['Requirements', 'ircc']] }
];

window.Site = { projects: projects, jobs: jobs, skills: skills };
}());

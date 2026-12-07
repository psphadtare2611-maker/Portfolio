// Figures come from each project's notebook, test suite or README.
const GITHUB = 'https://github.com/psphadtare2611-maker';

export const PROJECTS = [
  {
    title: 'Mental Health Score Predictor',
    kind: 'Machine learning · Full stack',
    shot: 'shots/mh_result.webp',
    alt: 'Result screen of the app showing a predicted score of 6.44 on a scale, with a plain explanation.',
    text: 'Predicts a student\'s mental health score from 12 social media and lifestyle answers, then explains what the number means and how far to trust it.',
    facts: [['0.88', 'R² on test data'], ['±0.35', 'average error'], ['12', 'input features']],
    stack: ['Python', 'scikit-learn', 'FastAPI', 'JavaScript'],
    links: [['GitHub', `${GITHUB}/Mental-health-Prediction`], ['Live API', 'https://mental-health-prediction-tqei.onrender.com/docs']],
  },
  {
    title: 'Heart Disease Prediction',
    kind: 'Machine learning · Web app',
    shot: 'shots/heart_result.webp',
    alt: 'Result page showing a low heart disease risk prediction with the model probability and a summary of the inputs.',
    text: 'A Flask app that takes 11 clinical measurements and returns a risk prediction with its probability. I compared five classifiers before choosing Logistic Regression.',
    facts: [['87%', 'test accuracy'], ['0.88', 'F1 score'], ['5', 'models compared']],
    stack: ['Python', 'Flask', 'scikit-learn', 'pandas', 'Bootstrap'],
    links: [['Live demo', 'https://heart-disease-prediction-mmd2.onrender.com'], ['GitHub', `${GITHUB}/heart-disease-prediction`]],
    note: 'The demo is on a free host, so the first load can take up to a minute.',
  },
  {
    title: 'Library Management System',
    kind: 'Desktop · Mobile',
    shot: 'shots/lib_books.webp',
    alt: 'Book Catalog screen of the desktop app with a sidebar and a searchable table of books.',
    text: 'A layered desktop app for tracking books, borrowers and full lending history, with atomic issue and return transactions. Also available as an offline Flutter app for Android.',
    facts: [['11', 'app screens'], ['2', 'platforms'], ['3', 'layers: UI, service, data']],
    stack: ['Python', 'Tkinter', 'SQL Server', 'Flutter', 'SQLite'],
    links: [['GitHub', `${GITHUB}/Library-Management-System`]],
  },
  {
    title: 'KTC Billing Software',
    kind: 'Desktop · Built for my shop',
    shot: 'shots/ktc_dashboard.webp',
    alt: 'Dashboard of the billing software showing sales totals, pending payments and recent transactions, filled with demo data.',
    text: 'Offline billing for my produce commission shop, in English and Marathi: bills, farmer settlements, trader collections, reports, A4 and thermal printing, and automatic backups.',
    facts: [['90', 'automated tests'], ['2', 'languages'], ['100%', 'offline']],
    stack: ['Python', 'PySide6', 'SQLAlchemy', 'ReportLab', 'pytest'],
    links: [],
    note: 'Private code, because it runs a real business. Screenshot uses demo data.',
  },
];

/**
 * Curated dictionary of skills/technologies recognised by the job-description
 * extractor. Matching is case-insensitive on word boundaries; multi-word
 * entries are matched as phrases.
 */
export const KNOWN_SKILLS: string[] = [
  // Languages
  "javascript", "typescript", "python", "java", "c#", "c++", "go", "golang", "rust", "ruby",
  "php", "swift", "kotlin", "scala", "r", "sql", "html", "css", "bash", "powershell", "dart",
  // Frontend
  "react", "next.js", "nextjs", "angular", "vue", "svelte", "redux", "tailwind", "webpack",
  "vite", "storybook", "react native", "flutter",
  // Backend
  "node.js", "nodejs", "express", "nestjs", "django", "flask", "fastapi", "spring", "spring boot",
  ".net", "rails", "laravel", "graphql", "rest", "grpc", "microservices", "websockets",
  // Data
  "postgresql", "postgres", "mysql", "mongodb", "redis", "elasticsearch", "dynamodb", "cassandra",
  "kafka", "rabbitmq", "spark", "hadoop", "airflow", "dbt", "snowflake", "bigquery", "redshift",
  "pandas", "numpy", "tensorflow", "pytorch", "scikit-learn", "machine learning", "deep learning",
  "data engineering", "data science", "etl", "nlp", "computer vision", "llm", "generative ai",
  // Cloud & DevOps
  "aws", "azure", "gcp", "google cloud", "docker", "kubernetes", "terraform", "ansible",
  "jenkins", "github actions", "gitlab ci", "ci/cd", "helm", "prometheus", "grafana",
  "datadog", "serverless", "lambda", "cloudformation", "linux", "nginx",
  // Architecture & practices
  "system design", "distributed systems", "event-driven", "domain-driven design", "tdd",
  "unit testing", "integration testing", "playwright", "cypress", "selenium", "jest",
  "agile", "scrum", "kanban", "devops", "sre", "observability", "oauth", "security",
  "performance optimization", "accessibility", "wcag", "design systems",
  // Business / management
  "product management", "project management", "stakeholder management", "roadmap",
  "budgeting", "forecasting", "p&l", "okrs", "kpis", "vendor management", "hiring",
  "mentoring", "coaching", "leadership", "cross-functional", "communication",
  "presentation", "negotiation", "salesforce", "sap", "jira", "confluence", "figma",
  "excel", "tableau", "power bi", "looker", "a/b testing", "seo", "crm",
];

export const STOPWORDS = new Set(
  `a an and are as at be by for from has have i in is it its of on or our that the their this to was we will with you your years experience work team strong ability skills including etc plus required preferred must nice knowledge understanding excellent good great using use build working across new role job candidate looking join company us who what when where all any both each few more most other some such no nor not only own same so than too very s t can just should now`.split(/\s+/),
);

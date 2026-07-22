/**
 * Seeds a demo account with a realistic fictional profile and one resume.
 * Run with: npm run db:seed
 * Sign in with demo@compactcv.dev / DemoPassword123
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@compactcv.dev";

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) {
    console.log("Demo user already seeded — skipping.");
    return;
  }

  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Priya Raman",
      passwordHash: await bcrypt.hash("DemoPassword123", 12),
      emailVerifiedAt: new Date(),
    },
  });

  const profile = await prisma.masterProfile.create({
    data: {
      userId: user.id,
      contact: {
        fullName: "Priya Raman",
        preferredName: "Priya",
        headline: "Senior Full-Stack Engineer",
        email: "priya.raman@example.com",
        phone: "+91 98765 43210",
        city: "Bengaluru",
        state: "Karnataka",
        country: "India",
        linkedin: "https://www.linkedin.com/in/priya-raman-example",
        github: "https://github.com/priya-raman-example",
        portfolio: "https://priyaraman.example.dev",
        workAuthorization: "Authorized to work in India",
        willingToRelocate: true,
        preferredLocations: ["Bengaluru", "Remote"],
        workMode: "hybrid",
      },
      summary: {
        headline: "Senior Full-Stack Engineer",
        summary:
          "Full-stack engineer with 8 years of experience building high-traffic web platforms in fintech and e-commerce. Led migrations to event-driven microservices serving 4M+ monthly users, cutting infrastructure cost 31%. Comfortable owning products end to end — architecture, delivery, mentoring and stakeholder communication.",
        yearsOfExperience: 8,
        primaryDomain: "Fintech & e-commerce platforms",
        targetRoles: ["Senior Software Engineer", "Staff Engineer"],
        targetSeniority: "senior",
        specialisations: ["Distributed systems", "React/Node platforms", "Cloud cost optimization"],
      },
    },
  });

  const experiences = [
    {
      employer: "Finlex Technologies",
      title: "Senior Software Engineer",
      employmentType: "full-time",
      startDate: "2021-04",
      endDate: "",
      current: true,
      city: "Bengaluru",
      country: "India",
      workMode: "hybrid",
      teamSize: "8 engineers",
      reporting: "Reports to Director of Engineering; mentors 3 engineers",
      summary:
        "Own the payments platform (₹1,200 Cr annual volume) across architecture, delivery and reliability.",
      responsibilities: [],
      achievements: [
        {
          id: randomUUID(),
          text: "Led migration from a monolith to event-driven microservices on Kubernetes, reducing deploy time from 45 minutes to 6",
          metric: "45 min → 6 min deploys",
          technologies: ["Kubernetes", "Kafka", "Node.js"],
          tags: ["architecture", "devops"],
          importance: "high",
          hidden: false,
        },
        {
          id: randomUUID(),
          text: "Cut cloud infrastructure spend 31% by rightsizing workloads and moving batch jobs to spot instances",
          metric: "31% cost reduction",
          technologies: ["AWS", "Terraform"],
          tags: ["cost"],
          importance: "high",
          hidden: false,
        },
        {
          id: randomUUID(),
          text: "Designed idempotent payment-retry pipeline that raised transaction success rate from 97.1% to 99.4%",
          metric: "+2.3pp success rate",
          technologies: ["PostgreSQL", "Kafka"],
          tags: ["payments"],
          importance: "high",
          hidden: false,
        },
        {
          id: randomUUID(),
          text: "Mentored 3 engineers to promotion through design reviews and pairing",
          metric: "3 promotions",
          technologies: [],
          tags: ["leadership"],
          importance: "normal",
          hidden: false,
        },
      ],
      technologies: ["TypeScript", "Node.js", "React", "PostgreSQL", "Kafka", "AWS", "Kubernetes"],
      domain: "Fintech",
      links: [],
      products: ["FinlexPay"],
      tags: ["backend", "platform"],
    },
    {
      employer: "CartWheel Commerce",
      title: "Software Engineer II",
      employmentType: "full-time",
      startDate: "2018-06",
      endDate: "2021-03",
      current: false,
      city: "Chennai",
      country: "India",
      workMode: "onsite",
      summary: "Built storefront and checkout features for a marketplace with 4M monthly users.",
      responsibilities: [],
      achievements: [
        {
          id: randomUUID(),
          text: "Rebuilt checkout flow in React with server-driven validation, lifting conversion 12% on mobile",
          metric: "+12% mobile conversion",
          technologies: ["React", "Redux"],
          tags: ["frontend"],
          importance: "high",
          hidden: false,
        },
        {
          id: randomUUID(),
          text: "Introduced contract tests between storefront and order services, cutting integration regressions by half",
          metric: "-50% regressions",
          technologies: ["Jest", "Pact"],
          tags: ["testing"],
          importance: "normal",
          hidden: false,
        },
        {
          id: randomUUID(),
          text: "Optimized product-listing queries and caching, reducing p95 page load from 3.8s to 1.4s",
          metric: "p95 3.8s → 1.4s",
          technologies: ["PostgreSQL", "Redis"],
          tags: ["performance"],
          importance: "high",
          hidden: false,
        },
      ],
      technologies: ["JavaScript", "React", "Node.js", "Redis", "PostgreSQL"],
      domain: "E-commerce",
      links: [],
      tags: ["frontend", "backend"],
    },
    {
      employer: "BrightApps Studio",
      title: "Software Engineer",
      employmentType: "full-time",
      startDate: "2016-07",
      endDate: "2018-05",
      current: false,
      city: "Chennai",
      country: "India",
      summary: "Delivered web applications for SMB clients across logistics and healthcare.",
      responsibilities: [
        "Built and shipped 6 client web applications end to end on a two-person team",
        "Owned client communication, estimation and release management",
      ],
      achievements: [],
      technologies: ["PHP", "Laravel", "MySQL", "jQuery"],
      links: [],
      tags: [],
    },
  ];

  for (let i = 0; i < experiences.length; i++) {
    await prisma.workExperience.create({
      data: { profileId: profile.id, sortOrder: i, data: experiences[i]! },
    });
  }

  await prisma.project.create({
    data: {
      profileId: profile.id,
      sortOrder: 0,
      data: {
        name: "LedgerLite",
        kind: "personal",
        role: "Creator & maintainer",
        startDate: "2022-01",
        endDate: "",
        status: "ongoing",
        problem: "Small merchants lacked a free double-entry ledger that works offline.",
        solution: "Open-source PWA ledger with offline-first sync and conflict resolution.",
        contributions: [
          "Designed CRDT-based sync engine handling 10k+ offline transactions per device",
          "Grew to 1.9k GitHub stars and 40+ contributors",
        ],
        technologies: ["TypeScript", "IndexedDB", "Service Workers"],
        repoUrl: "https://github.com/priya-raman-example/ledgerlite",
        outcome: "1.9k stars, used by 300+ merchants",
      },
    },
  });

  await prisma.education.create({
    data: {
      profileId: profile.id,
      sortOrder: 0,
      data: {
        institution: "Anna University",
        degree: "B.E.",
        field: "Computer Science and Engineering",
        startYear: "2012",
        endYear: "2016",
        grade: "8.6 CGPA",
        location: "Chennai, India",
        honours: ["First Class with Distinction"],
      },
    },
  });

  const skillCategories = [
    {
      name: "Languages",
      skills: ["TypeScript", "JavaScript", "SQL", "Python"].map((name) => ({
        id: randomUUID(), name, proficiency: "expert", yearsOfExperience: null, lastUsed: "", evidence: "", certification: "", relevance: "high",
      })),
    },
    {
      name: "Frameworks & Runtime",
      skills: ["React", "Next.js", "Node.js", "Express"].map((name) => ({
        id: randomUUID(), name, proficiency: "expert", yearsOfExperience: null, lastUsed: "", evidence: "", certification: "", relevance: "high",
      })),
    },
    {
      name: "Data & Infrastructure",
      skills: ["PostgreSQL", "Redis", "Kafka", "AWS", "Kubernetes", "Terraform"].map((name) => ({
        id: randomUUID(), name, proficiency: "advanced", yearsOfExperience: null, lastUsed: "", evidence: "", certification: "", relevance: "normal",
      })),
    },
  ];
  for (let i = 0; i < skillCategories.length; i++) {
    await prisma.skillCategory.create({
      data: { profileId: profile.id, sortOrder: i, data: skillCategories[i]! },
    });
  }

  await prisma.certification.create({
    data: {
      profileId: profile.id,
      sortOrder: 0,
      data: {
        name: "AWS Certified Solutions Architect – Associate",
        issuer: "Amazon Web Services",
        issueDate: "2023-08",
        expiryDate: "2026-08",
        credentialUrl: "https://www.credly.com/example",
        status: "active",
      },
    },
  });

  await prisma.language.createMany({
    data: [
      { profileId: profile.id, sortOrder: 0, data: { name: "English", proficiency: "fluent" } },
      { profileId: profile.id, sortOrder: 1, data: { name: "Tamil", proficiency: "native" } },
      { profileId: profile.id, sortOrder: 2, data: { name: "Hindi", proficiency: "professional" } },
    ],
  });

  await prisma.resume.create({
    data: {
      userId: user.id,
      profileId: profile.id,
      name: "Senior Engineer — Product companies",
      targetRole: "Senior Software Engineer",
      templateId: "ats-classic",
      pageSize: "A4",
      pageLimit: 2,
      sections: [
        { key: "summary", visible: true, sortOrder: 0, customTitle: "" },
        { key: "experience", visible: true, sortOrder: 1, customTitle: "" },
        { key: "skills", visible: true, sortOrder: 2, customTitle: "" },
        { key: "projects", visible: true, sortOrder: 3, customTitle: "" },
        { key: "education", visible: true, sortOrder: 4, customTitle: "" },
        { key: "certifications", visible: true, sortOrder: 5, customTitle: "" },
        { key: "languages", visible: true, sortOrder: 6, customTitle: "" },
        { key: "awards", visible: false, sortOrder: 7, customTitle: "" },
        { key: "publications", visible: false, sortOrder: 8, customTitle: "" },
        { key: "patents", visible: false, sortOrder: 9, customTitle: "" },
        { key: "volunteering", visible: false, sortOrder: 10, customTitle: "" },
        { key: "courses", visible: false, sortOrder: 11, customTitle: "" },
        { key: "memberships", visible: false, sortOrder: 12, customTitle: "" },
        { key: "careerBreaks", visible: false, sortOrder: 13, customTitle: "" },
        { key: "custom", visible: false, sortOrder: 14, customTitle: "" },
      ],
      selections: {},
      overrides: {},
      theme: {
        accent: "#1d4ed8",
        fontFamily: "sans",
        fontScale: 1,
        marginScale: 1,
        lineSpacing: 1.4,
        dateStyle: "MMM YYYY",
        bulletStyle: "disc",
        headerArrangement: "left",
      },
    },
  });

  console.log(`Seeded demo user: ${DEMO_EMAIL} / DemoPassword123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

export const me = {
  name: 'Adheeb Abdulla',
  role: 'Software Engineer',
  focus: '.NET · ERP · business systems',
  city: 'Dubai',
  status: 'In Dubai · Available now',
  email: 'adheebabdullavp@gmail.com',
  phone: '+971 50 874 3256',
  tel: 'tel:+971508743256',
  whatsapp: 'https://wa.me/971508743256',
  linkedin: 'https://www.linkedin.com/in/adheeb-abdullavp/',
  github: 'https://github.com/adheebabdulla007',
  cv: 'Adheeb-Abdulla-CV.pdf',
  summary:
    'Software engineer in Dubai. C# and .NET, a year inside a jewellery ERP used by 500+ retailers, and sole developer of the platform that onboarded the company’s first GCC client.',
};

export type Project = {
  slug: string;
  name: string;
  kicker: string;
  line: string;
  tone: 'teal' | 'sand' | 'coral' | 'ink';
};

export const projects: Project[] = [
  { slug: 'gcc-onboarding', name: 'GCC Onboarding Platform', kicker: 'Logiology · 2026 · Sole developer', line: 'Built from scratch. Took a GCC jewellery retailer live on our ERP.', tone: 'teal' },
  { slug: 'jewellery-erp', name: 'Jewellery ERP', kicker: 'Logiology · 2025–26 · Product engineering', line: 'Features, production fixes and a faster startup, for 500+ retailers.', tone: 'sand' },
  { slug: 'pursuit', name: 'Pursuit', kicker: 'Independent · open source', line: 'Multi-tenant hiring platform on .NET 10, built like it’s going to production.', tone: 'coral' },
  { slug: 'speech-ai', name: 'Speech & Language AI', kicker: 'College + HeveaHill · 2025', line: 'Abusive-language detection from speech, and a healthcare voice agent prototype.', tone: 'ink' },
];

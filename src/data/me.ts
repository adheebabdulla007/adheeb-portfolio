// Facts used across the site. Source: CV and work documentation (Logiology, Oct 2025 – Aug 2026).
export const me = {
  name: 'Adheeb Abdulla',
  role: 'Software Engineer',
  focus: '.NET',
  city: 'Dubai',
  email: 'adheebabdullavp@gmail.com',
  phone: '+971 50 874 3256',
  tel: 'tel:+971508743256',
  whatsapp: 'https://wa.me/971508743256',
  linkedin: 'https://www.linkedin.com/in/adheeb-abdullavp/',
  github: 'https://github.com/adheebabdulla007',
  pursuit: 'https://github.com/adheebabdulla007/pursuit',
  cv: 'Adheeb-Abdulla-CV.pdf',
  summary:
    'Adheeb Abdulla, software engineer in Dubai working in C# and .NET. Built and owned the application that moved a GCC jewellery retailer’s history into a new ERP: 130K+ vouchers, 14 locations.',
};

/** Chapters, most important first. `tone` alternates dark and light. `tc` is the timecode shown on the title card. */
export const chapters = [
  { id: 'gcc', n: '01', title: 'The first GCC client', tone: 'dark', tc: '00:01:12' },
  { id: 'product', n: '02', title: 'The product', tone: 'light', tc: '00:09:40' },
  { id: 'pursuit', n: '03', title: 'My own build', tone: 'dark', tc: '00:17:05' },
  { id: 'now', n: '04', title: 'Now', tone: 'light', tc: '00:24:30' },
] as const;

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

/** Chapters, in order. `id` is the anchor; `tc` is the film timecode shown on the title card. */
export const chapters = [
  { id: 'origins', n: '01', title: 'Origins', place: 'Thalassery, Kerala', when: '2021 – 2025', tc: '00:01:12' },
  { id: 'product', n: '02', title: 'Inside the product', place: 'Kozhikode, Kerala', when: 'Oct – Dec 2025', tc: '00:04:40' },
  { id: 'problem', n: '03', title: 'The problem', place: 'Kozhikode → the Gulf', when: 'January 2026', tc: '00:09:05' },
  { id: 'build', n: '04', title: 'The build', place: 'Sole developer', when: 'Jan – Aug 2026', tc: '00:13:27' },
  { id: 'live', n: '05', title: 'Go-live', place: 'Head office and branches', when: '2026', tc: '00:21:50' },
  { id: 'pursuit', n: '06', title: 'My own build', place: 'Pursuit, open source', when: 'Independent', tc: '00:25:14' },
  { id: 'now', n: '07', title: 'Now', place: 'Dubai', when: 'Today', tc: '00:29:38' },
] as const;

-- Seed the five clubs exactly as they are defined in the frontend.
-- This migration intentionally preserves public.club_applications.club_id foreign keys.

insert into public.clubs (
  id,
  slug,
  name,
  tagline,
  category,
  description,
  mission,
  expected_participation
) values
  (
    'dev-club',
    'development-club',
    'Development Club',
    'Architect scalable web systems, cross-platform apps, and open-source software.',
    'Software Engineering',
    'A community of builders dedicated to production engineering standards, full-stack systems, and open-source sprints. Members learn React, Next.js, TypeScript, backend APIs, PostgreSQL, Supabase, Docker and CI/CD through real-world projects.',
    'To transform theoretical programming knowledge into production-ready software engineering mastery through collaborative real-world projects.',
    '4 to 6 hours per week (sprint meetups, async Discord collaboration, and code contributions).'
  ),
  (
    'ai-data-club',
    'ai-data-science-club',
    'Artificial Intelligence & Data Science Club',
    'Explore machine learning models, generative AI workflows, and data pipelines.',
    'Artificial Intelligence',
    'The AI & Data Science Club unites students interested in transforming raw data into actionable insights and intelligent systems. Members build with classical machine learning, computer vision, LLM agents, RAG and generative AI workflows.',
    'To empower students with deep theoretical comprehension and practical engineering capability in machine learning, deep learning, and intelligent data systems.',
    '4 to 5 hours per week (paper reviews, lab notebooks, and project builds).'
  ),
  (
    'design-creative-club',
    'design-creative-club',
    'Design & Creative Club',
    'Craft intuitive user interfaces, visual design systems, and delightful digital experiences.',
    'Product & Design',
    'The Design & Creative Club brings together visual thinkers, UX researchers, product designers, and creative storytellers. Members master design systems, wireframing, Figma prototyping and user psychology while partnering with developer tracks.',
    'To cultivate human-centered design instincts, aesthetic excellence, and cross-functional product design expertise in student creators.',
    '3 to 5 hours per week (design critiques, prototype sprints, and peer reviews).'
  ),
  (
    'cyber-cloud-club',
    'cybersecurity-cloud-club',
    'Cybersecurity & Cloud Club',
    'Defend systems, explore ethical hacking, and configure resilient cloud infrastructure.',
    'Security & DevOps',
    'The Cybersecurity & Cloud Club is where students learn to secure the digital world and run resilient cloud workloads. Members study web security, CTF challenges, AWS/GCP architecture, Kubernetes and defensive cloud operations.',
    'To build a generation of ethical security engineers and cloud architects capable of designing, auditing, and defending modern computing platforms.',
    '4 to 5 hours per week (CTF practices, lab exercises, and security research).'
  ),
  (
    'innovation-club',
    'innovation-entrepreneurship-club',
    'Innovation & Entrepreneurship Club',
    'Turn student ideas into viable products, pitch decks, and scalable ventures.',
    'Venture & Product',
    'The Innovation & Entrepreneurship Club is Teklozy''s startup incubator track. Students validate customer problems, build lean MVPs, understand unit economics, pitch to mentors and collaborate to launch actual solutions.',
    'To foster student entrepreneurship, commercial acumen, and customer empathy, turning technical skill into real-world business impact.',
    '3 to 5 hours per week (pitch practice, mentor check-ins, and team strategy).'
  )
 on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  tagline = excluded.tagline,
  category = excluded.category,
  description = excluded.description,
  mission = excluded.mission,
  expected_participation = excluded.expected_participation;

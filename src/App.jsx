import { useState, useEffect } from 'react'
import headshot from './assets/headshot.png'
import risingForceLogo from './assets/rising-force-direct.png'
import coderSchoolLogo from './assets/the-coder-school.png'
import askTrooshLogo from './assets/asktroosh.png'
import './App.css'

const FEATURED = [
  {
    name: 'Cloud WMS with Agentic AI',
    description:
      'Warehouse management system with a Claude-powered operations agent built in. The Spring Boot core handles ledger-based inventory, wave planning, replenishment, and certified task execution, kept correct under concurrency with database-enforced invariants, deadlock-free row locking, and idempotent commands, verified by 240+ tests including 50-way concurrent runs. The agent diagnoses blocked waves through read-only WMS tools and files fixes a supervisor must approve. Deployed serverless on AWS via Terraform and GitHub Actions OIDC, with keyless Claude access through workload identity federation.',
    tech: ['Java', 'Spring Boot', 'MySQL', 'Python', 'FastAPI', 'Claude API', 'React', 'AWS Lambda', 'Terraform'],
    github: 'https://github.com/2u5hi/cloud-wms-agentic-ai',
    live: 'https://dana7rqasft6b.cloudfront.net',
    snippets: [
      {
        file: 'agent.py',
        code: `async def investigate(self, wave: int, question: str | None = None):
    # the diagnosis is deterministic and cheap, so fetch it up front:
    # the model spends tokens explaining and deciding, not joining tables
    self._budget.check()
    diagnosis = await self._wms.diagnosis(wave)
    pending = await self._wms.open_proposals(wave)
    messages = [{"role": "user", "content": prompt(wave, question,
                                                   diagnosis, pending)}]

    for _ in range(self._settings.max_tool_calls + 1):
        response = await self._client.messages.create(
            model=self._settings.model,
            system=SYSTEM_PROMPT,
            tools=TOOLS,          # read-only tools + a final \`report\`
            messages=messages,
        )
        self._budget.record(cost_of(response.usage))

        uses = [b for b in response.content if b.type == "tool_use"]
        report = next((u for u in uses if u.name == "report"), None)
        if report is not None:
            # the agent never mutates the warehouse: each fix is filed
            # as a proposal the WMS validates and a supervisor approves
            return await self._finish(wave, report.input)

        results = [{"type": "tool_result", "tool_use_id": u.id,
                    "content": json.dumps(await run_tool(u.name, u.input,
                                                         self._wms))}
                   for u in uses]
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})`,
      },
      {
        file: 'TaskRepository.java',
        code: `/**
 * Candidates are read without locking, then claimed with a conditional
 * update: whoever's update changes the row wins. ORDER BY ... LIMIT 1
 * FOR UPDATE SKIP LOCKED looks simpler but is wrong here: MySQL locks
 * every row it scans before sorting, so the first worker would lock
 * the whole queue.
 */
Optional<Long> claimNext(long workerId, Long homeZoneId, Long zoneId) {
    List<Long> candidates = jdbc.sql("""
            SELECT t.id FROM task t
            JOIN wave w ON w.id = t.wave_id
            WHERE t.status = 'READY'
              AND w.status IN ('RELEASED', 'IN_PROGRESS')
              AND (:zone IS NULL OR t.zone_id = :zone)
              AND (t.required_equipment IS NULL OR EXISTS (
                    SELECT 1 FROM worker_equipment we
                    WHERE we.worker_id = :workerId
                      AND we.equipment = t.required_equipment))
            ORDER BY t.priority, (t.type = 'REPLENISH') DESC,
                     (t.zone_id <=> :homeZone) DESC, t.sequence, t.id
            LIMIT :candidates""")
        .param("workerId", workerId).param("homeZone", homeZoneId)
        .param("zone", zoneId).param("candidates", CLAIM_CANDIDATES)
        .query(Long.class).list();

    for (Long candidate : candidates) {
        int claimed = jdbc.sql("""
                UPDATE task SET status = 'ASSIGNED',
                    assigned_worker_id = ?, version = version + 1
                WHERE id = ? AND status = 'READY'""")
            .params(workerId, candidate).update();
        if (claimed == 1) return Optional.of(candidate);
    }
    return Optional.empty();
}`,
      },
    ],
  },
  {
    name: 'Lendable',
    reversed: true,
    file: 'underwriter.py',
    description:
      'Full-stack AI mortgage document analyzer that uses Claude Sonnet via AWS Bedrock to natively parse mortgage PDFs (W-2s, pay stubs, bank statements, and Form 1003), extracting income, FICO tier, DTI, and LTV inputs with cross-document consistency checks to produce structured underwriting recommendations. Secured with Clerk JWT middleware and shipped via Docker and GitHub Actions CI/CD to Fly.io.',
    tech: ['Python', 'FastAPI', 'React', 'AWS Bedrock', 'DynamoDB', 'S3', 'Docker', 'Fly.io'],
    github: 'https://github.com/2u5hi/lendable.ai',
    live: 'https://lendable.fly.dev/',
    snippet: `async def run_underwriting(doc_keys: list[str]) -> dict:
    # load each mortgage PDF from S3 and pass bytes
    # directly to Claude, no OCR, no text extraction
    content = []
    for key in doc_keys:
        obj = await s3.get_object(Bucket=BUCKET, Key=key)
        content.append({
            "type": "document",
            "source": {
                "type": "base64",
                "media_type": "application/pdf",
                "data": base64.b64encode(
                    await obj["Body"].read()
                ).decode(),
            },
        })
    content.append({"type": "text", "text": UNDERWRITING_PROMPT})

    resp = bedrock.invoke_model(
        modelId="anthropic.claude-sonnet-4-5",
        body=json.dumps({
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 2048,
            "messages": [{"role": "user", "content": content}],
        }),
    )
    return parse_recommendation(
        json.loads(resp["body"].read())["content"][0]["text"]
    )`,
  },
  {
    name: 'AI Podcast Clipper',
    file: 'main.py',
    description:
      'Extended an open source app that turns long videos into short captioned clips, adding YouTube import, a configurable watermark, and a cloud deployment across Vercel, Modal, and AWS S3. Made AI clip selection reliable with a strict JSON schema, retries across several Gemini models, a parser that rescues cut off responses, and a filter for clip length. Added a recovery path to the job queue so clips that finish after a request times out still reach the user.',
    tech: ['Next.js', 'TypeScript', 'Python', 'Modal', 'Inngest', 'S3'],
    github: 'https://github.com/2u5hi/ai-podcast-clipper',
    snippet: `def process_clip(base_dir, src_video, s3_key, start, end,
                 idx, transcript_segments):
    clip_dir = base_dir / f"clip_{idx}"
    segment = clip_dir / "segment.mp4"
    audio = clip_dir / "pyavi" / "audio.wav"

    # 1. cut the moment Gemini picked, split off the audio
    subprocess.run(
        f"ffmpeg -i {src_video} -ss {start} -t {end - start} {segment}",
        shell=True, check=True)
    subprocess.run(
        f"ffmpeg -i {segment} -vn -acodec pcm_s16le "
        f"-ar 16000 -ac 1 {audio}", shell=True, check=True)

    # 2. active-speaker detection (TalkNet) to find who's talking
    subprocess.run(
        f"python demoTalkNet.py --videoName clip_{idx} "
        f"--videoFolder {base_dir} --pretrainModel pretrain_TalkSet.model",
        cwd="/asd", shell=True)
    tracks = pickle.load(open(clip_dir / "pywork" / "tracks.pckl", "rb"))
    scores = pickle.load(open(clip_dir / "pywork" / "scores.pckl", "rb"))

    # 3. crop vertical around the speaker, burn captions, watermark
    create_vertical_video(tracks, scores, frames, audio, vertical_path)
    create_subtitles_with_ffmpeg(transcript_segments, start, end,
                                 vertical_path, subtitled, max_words=5)
    subprocess.run(
        f'ffmpeg -y -i {subtitled} '
        f'-vf "drawtext=text={WATERMARK}:x=w-tw-30:y=30:'
        f'fontcolor=white@0.6:box=1:boxcolor=black@0.3" '
        f'-c:v h264 -crf 23 -c:a copy {final}', shell=True, check=True)

    s3.upload_file(str(final), BUCKET, output_key)`,
  },
]

const PROJECTS = [
  {
    name: 'CorrLabX',
    description:
      'Full-stack quantitative research platform for identifying pricing inefficiencies in equity markets. The scoring engine combines return autocorrelation, volatility clustering, and ARIMA predictive edge into a weighted composite score surfacing tradeable inefficiencies across 10+ equity pairs.',
    tech: ['Python', 'React', 'Node.js', 'Express', 'Pandas', 'statsmodels', 'Railway', 'Vercel'],
    github: 'https://github.com/2u5hi/CorrLabX',
    live: 'https://corr-lab-x.vercel.app/',
  },
  {
    name: 'TravelMS',
    description:
      'Full-stack travel management system with a normalized MySQL schema across 5+ entity types. Responsive Angular frontend with dynamic route-based views and integrated RESTful endpoints for real-time data binding.',
    tech: ['Angular', 'TypeScript', 'Node.js', 'Express', 'MySQL', 'Vercel'],
    github: 'https://github.com/2u5hi/TravelMS_SWE',
    live: 'https://travel-ms-swe.vercel.app/',
  },
  {
    name: 'Midas Core',
    description:
      'Financial transaction processing service consuming real-time Kafka events with atomic transaction management ensuring 100% consistency under concurrent load. Integrated external Incentive REST API post-validation.',
    tech: ['Java', 'Spring Boot', 'Apache Kafka', 'Spring Data JPA', 'H2', 'REST'],
    tag: 'JPMorgan Chase Forage',
    github: 'https://github.com/2u5hi/midas-core',
  },
  {
    name: 'JJS Gamepad',
    description:
      'Low-latency input remapper translating keyboard and mouse into a virtual Xbox 360 controller at ~250 Hz via the ViGEmBus driver. Features raw mouse capture compatible with pointer lock, input suppression to prevent device-mode flickering, and configurable right-stick camera smoothing with decay.',
    tech: ['Python', 'vgamepad', 'ViGEmBus', 'Win32 Raw Input'],
    github: 'https://github.com/2u5hi/jjs_gamepad',
  },
  {
    name: 'Daikibo Analysis',
    description:
      'Telemetry analysis across 4 global Daikibo facilities with interactive Tableau dashboards identifying downtime by factory and device type. Includes gender pay equity classification using conditional scoring formulas.',
    tech: ['Tableau', 'Excel'],
    tag: 'Deloitte Forage',
  },
]

const EXPERIENCE = [
  {
    role: 'Programming Instructor',
    org: 'theCoderSchool',
    logo: coderSchoolLogo,
    location: 'Johns Creek / Suwanee, GA',
    range: 'Nov 2026 – Dec 2026',
    bullets: [
      'Taught Python, Java, and JavaScript to students ages 6 to 18, guiding each through projects they built themselves',
    ],
  },
  {
    role: 'Senior Account Manager',
    org: 'Rising Force Direct',
    logo: risingForceLogo,
    location: 'Atlanta, GA',
    range: 'Aug 2026 – Nov 2026',
    bullets: [
      'Promoted into leadership in the first week selling AT&T Fiber, then built and developed a team of representatives',
    ],
  },
  {
    role: 'Software Engineer Intern',
    org: 'AskTroosh',
    logo: askTrooshLogo,
    location: 'Alpharetta, GA',
    range: 'Oct 2025 – May 2026',
    bullets: [
      'Built a React product page for a TikTok live auction seller that shows item details when Python reads a scanned SKU',
      'Gathered requirements from the owner and wrote the shipment grouping that matches sold items to buyers',
    ],
  },
  {
    role: 'Software Engineering Capstone · Team Lead',
    org: 'Georgia State University',
    location: 'Atlanta, GA',
    range: 'Jan 2026 – May 2026',
    bullets: [
      'Led a student engineering team building TravelMS, a full-stack travel management platform, running Agile sprints and owning architecture and database schema decisions captured in sprint documentation',
      'Designed a normalized MySQL schema across 5+ entity types enforcing referential integrity, and defined the REST API contract between an Angular/TypeScript frontend and a Node.js/Express backend',
      'Coordinated task distribution and integration across the team, delivering route-based views with real-time data binding',
    ],
  },
  {
    role: 'Freelance Web Developer',
    org: 'NGAO Security LLC',
    location: 'Atlanta, GA',
    range: 'Apr 2025 – Aug 2025',
    bullets: [
      'Replaced a basic contact page with a full website in HTML, CSS, and JavaScript, including a service request form',
      'Pitched the site to the owner, gathered his requirements, and delivered it solo, with pages structured for search engines',
    ],
  },
  {
    role: 'Head of Alumni Relations · Health & Safety Rep. · VP Committee',
    org: 'Alpha Tau Omega, Eta Beta Chapter',
    location: 'Georgia State University',
    range: 'Aug 2023 – May 2026',
    bullets: [
      'Organized 10+ events per semester coordinating logistics, vendors, and guest lists for 50+ chapter members',
      'Managed chapter scheduling, communications, and operational planning across multiple concurrent committees',
    ],
  },
  {
    role: 'B.S. Computer Science · Honors College',
    org: 'Georgia State University',
    location: 'Atlanta, GA',
    range: 'Aug 2023 – Aug 2026',
    bullets: [
      "GPA: 3.36 | GSU Honors College | Dean's List (Spring 2026) | President's List (Summer 2026)",
      'Relevant coursework: Data Structures & Algorithms, Data Science, Probability & Statistics, Software Engineering, Database Systems',
    ],
  },
]

const SKILLS = {
  Languages: ['Python', 'JavaScript', 'TypeScript', 'Java', 'SQL', 'HTML/CSS'],
  Frameworks: ['React', 'Angular', 'FastAPI', 'Spring Boot', 'Node.js', 'Express', 'Pandas'],
  Tools: ['Git', 'Docker', 'AWS', 'Terraform', 'MySQL', 'Apache Kafka', 'Vercel', 'Fly.io', 'Tableau'],
}

const CERTIFICATION = {
  title: 'Microsoft Technology Associate',
  issuer: 'Issued by Microsoft',
  exams: [
    { name: 'Introduction to Programming Using Java' },
    { name: 'Software Development Fundamentals', date: 'Apr 2022' },
  ],
}

function MicrosoftLogo() {
  return (
    <svg viewBox="0 0 23 23" width="36" height="36" aria-hidden="true">
      <rect x="1" y="1" width="10" height="10" fill="#f25022" />
      <rect x="12" y="1" width="10" height="10" fill="#7fba00" />
      <rect x="1" y="12" width="10" height="10" fill="#00a4ef" />
      <rect x="12" y="12" width="10" height="10" fill="#ffb900" />
    </svg>
  )
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  )
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="40" height="40" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
    </svg>
  )
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
    </svg>
  )
}

function CodeWindow({ snippets }) {
  const [active, setActive] = useState(0)
  return (
    <div className="code-window">
      <div className="code-chrome">
        <span className="chrome-dot dot-red" />
        <span className="chrome-dot dot-yellow" />
        <span className="chrome-dot dot-green" />
        {snippets.length === 1 ? (
          <span className="chrome-file">{snippets[0].file}</span>
        ) : (
          <div className="chrome-tabs" role="tablist">
            {snippets.map((s, i) => (
              <button
                key={s.file}
                role="tab"
                aria-selected={i === active}
                className={`chrome-tab${i === active ? ' active' : ''}`}
                onClick={() => setActive(i)}
              >
                {s.file}
              </button>
            ))}
          </div>
        )}
      </div>
      <pre className="code-body"><code>{snippets[active].code}</code></pre>
    </div>
  )
}

export default function App() {
  const [activeSection, setActiveSection] = useState('hero')
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const els = document.querySelectorAll('.fade-in')
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          e.target.classList.toggle('visible', e.isIntersecting)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const sections = document.querySelectorAll('section[id]')
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActiveSection(e.target.id)
        })
      },
      { rootMargin: '-40% 0px -40% 0px' }
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [])

  const navIds = ['about', 'experience', 'projects', 'contact']

  return (
    <div className="app">
      <nav className={`navbar${scrolled ? ' scrolled' : ''}`}>
        <a href="#hero" className="nav-logo">
          DA<span className="cursor">_</span>
        </a>
        <ul className="nav-links">
          {navIds.map((id, i) => (
            <li key={id}>
              <a href={`#${id}`} className={activeSection === id ? 'active' : ''}>
                <span className="nav-num">0{i + 1}.</span> {id}
              </a>
            </li>
          ))}
          <li className="resume-dropdown">
            <button className="btn-nav">Resume ▾</button>
            <ul className="resume-menu">
              <li>
                <a href="/Dhanush_Annoji_SWE_Resume_2026-12-22.pdf" target="_blank" rel="noreferrer">
                  Software Engineer
                </a>
              </li>
              <li>
                <a href="/Dhanush Annoji Data Scientist.pdf" target="_blank" rel="noreferrer">
                  Data Scientist
                </a>
              </li>
            </ul>
          </li>
        </ul>
      </nav>

      {/* ── Hero ── */}
      <section id="hero">
        <div className="hero-inner">
          <p className="hero-greeting">Hi, my name is</p>
          <h1 className="hero-name">Dhanush Annoji.</h1>
          <h2 className="hero-sub-name">Software Engineer</h2>
          <p className="hero-desc">
            Computer Science graduate from Georgia State University’s Honors College.
            I build things that work: quantitative research tools, full-stack applications, and backend systems designed for real-world use.
          </p>
          <div className="hero-actions">
            <a href="#projects" className="btn btn-primary">
              Check out my work
            </a>
            <a href="mailto:dhanushannoji@gmail.com" className="btn btn-outline">
              Get in touch
            </a>
          </div>
        </div>

        <div className="social-sidebar">
          <a href="https://github.com/2u5hi" target="_blank" rel="noreferrer" aria-label="GitHub">
            <GitHubIcon />
          </a>
          <a
            href="https://www.linkedin.com/in/dhanush-annoji-45040b221/"
            target="_blank"
            rel="noreferrer"
            aria-label="LinkedIn"
          >
            <LinkedInIcon />
          </a>
          <div className="sidebar-line" />
        </div>

        <div className="email-sidebar">
          <a href="mailto:dhanushannoji@gmail.com">dhanushannoji@gmail.com</a>
          <div className="sidebar-line" />
        </div>
      </section>

      <main>
        {/* ── About ── */}
        <section id="about">
          <h2 className="section-heading fade-in">
            <span className="num">01.</span> About Me
          </h2>
          <div className="about-grid">
            <div className="about-text fade-in" style={{ transitionDelay: '100ms' }}>
              <p>
                I recently graduated from Georgia State University’s Honors College with a B.S. in Computer Science. My work sits at the intersection of backend engineering and data, from building a quantitative research platform that scores equity inefficiencies using ARIMA and autocorrelation analysis, to designing normalized schemas and RESTful APIs across full-stack applications.
              </p>
              <p>
                Outside of personal projects, I consulted for NGAO Security where I rebuilt their client-facing website and redesigned how clients request service. I’m drawn to problems where correctness actually matters, systems that have to hold up under real load, not just in demos.
              </p>
              <p>Here are some technologies I’ve been working with recently:</p>
              <div className="skills-grid">
                {Object.entries(SKILLS).map(([cat, items]) => (
                  <div key={cat}>
                    <h4>{cat}</h4>
                    <ul>
                      {items.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="certifications">
                <h4>Certifications</h4>
                <div className="cert-card">
                  <MicrosoftLogo />
                  <div>
                    <p className="cert-title">{CERTIFICATION.title}</p>
                    <p className="cert-issuer">{CERTIFICATION.issuer}</p>
                    <ul>
                      {CERTIFICATION.exams.map((e) => (
                        <li key={e.name}>
                          <span>
                            MTA: {e.name}
                            {e.date && <span className="cert-meta"> · {e.date}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="about-img fade-in" style={{ transitionDelay: '200ms' }}>
              <div className="img-wrapper">
                <img src={headshot} alt="Dhanush Annoji" />
              </div>
            </div>
          </div>
        </section>

        {/* ── Experience ── */}
        <section id="experience">
          <h2 className="section-heading fade-in">
            <span className="num">02.</span> Experience
          </h2>
          <div className="timeline">
            {EXPERIENCE.map((e, i) => (
              <div key={i} className="timeline-item fade-in" style={{ transitionDelay: `${i * 100}ms` }}>
                <div className="timeline-dot" />
                <div className="timeline-content">
                  <div className="timeline-header">
                    <div className="timeline-heading">
                      {e.logo && (
                        <div className="timeline-logo">
                          <img src={e.logo} alt={`${e.org} logo`} />
                        </div>
                      )}
                      <div>
                        <h3 className="timeline-role">{e.role}</h3>
                        <p className="timeline-org">{e.org} <span className="timeline-location">· {e.location}</span></p>
                      </div>
                    </div>
                    <span className="timeline-range">{e.range}</span>
                  </div>
                  <ul className="timeline-bullets">
                    {e.bullets.map((b, j) => <li key={j}>{b}</li>)}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Projects ── */}
        <section id="projects">
          <h2 className="section-heading fade-in">
            <span className="num">03.</span> Things I've Built
          </h2>
          {FEATURED.map((f) => {
            const info = (
              <div className="featured-info" key="info">
                <h3 className="featured-name">{f.name}</h3>
                <div className="featured-desc-box">
                  <p>{f.description}</p>
                </div>
                <ul className="featured-tech">
                  {f.tech.map((t) => <li key={t}>{t}</li>)}
                </ul>
                <div className="featured-links">
                  <a href={f.github} target="_blank" rel="noreferrer" aria-label={`${f.name} GitHub`}>
                    <GitHubIcon />
                  </a>
                  {f.live && (
                    <a href={f.live} target="_blank" rel="noreferrer" aria-label={`${f.name} live`}>
                      <ExternalIcon />
                    </a>
                  )}
                </div>
              </div>
            )
            const code = (
              <CodeWindow key="code" snippets={f.snippets ?? [{ file: f.file, code: f.snippet }]} />
            )
            return (
              <div className="featured-project fade-in" key={f.name}>
                <p className="featured-label">Featured Project</p>
                <div className={`featured-grid${f.reversed ? ' reversed' : ''}`}>
                  {f.reversed ? [code, info] : [info, code]}
                </div>
              </div>
            )
          })}

          <p className="other-projects-label">Other Projects</p>
          <div className="projects-grid">
            {PROJECTS.map((p, i) => (
              <article
                key={p.name}
                className="project-card fade-in"
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                <div className="card-top">
                  <div className="card-folder">
                    <FolderIcon />
                  </div>
                  <div className="card-links">
                    {p.github && (
                      <a href={p.github} target="_blank" rel="noreferrer" aria-label={`${p.name} GitHub`}>
                        <GitHubIcon />
                      </a>
                    )}
                    {p.live && (
                      <a href={p.live} target="_blank" rel="noreferrer" aria-label={`${p.name} live`}>
                        <ExternalIcon />
                      </a>
                    )}
                  </div>
                </div>
                {p.tag && <span className="card-tag">{p.tag}</span>}
                <h3 className="card-title">{p.name}</h3>
                <p className="card-desc">{p.description}</p>
                <ul className="card-tech">
                  {p.tech.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* ── Contact ── */}
        <section id="contact">
          <h2 className="section-heading centered fade-in">
            <span className="num">04.</span> What's Next?
          </h2>
          <p className="contact-sub fade-in" style={{ transitionDelay: '100ms' }}>Get In Touch</p>
          <p className="contact-desc fade-in" style={{ transitionDelay: '200ms' }}>
            I'm currently open to new opportunities. Whether you have a question, a project idea,
            or just want to say hi, my inbox is always open.
          </p>
          <a href="mailto:dhanushannoji@gmail.com" className="btn btn-primary btn-lg fade-in" style={{ transitionDelay: '300ms' }}>
            Say Hello
          </a>
          <div className="contact-links fade-in" style={{ transitionDelay: '400ms' }}>
            <a href="https://github.com/2u5hi" target="_blank" rel="noreferrer">
              <GitHubIcon /> GitHub
            </a>
            <a href="https://www.linkedin.com/in/dhanush-annoji-45040b221/" target="_blank" rel="noreferrer">
              <LinkedInIcon /> LinkedIn
            </a>
          </div>
        </section>
      </main>

      <footer>
        <p>Designed &amp; Built by Dhanush Annoji</p>
      </footer>
    </div>
  )
}

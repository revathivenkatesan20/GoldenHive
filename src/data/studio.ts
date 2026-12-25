export type DisciplineCategory = 'Architecture' | 'Product' | 'Exhibition';

export interface ProjectItem {
  id: string;
  title: string;
  client: string;
  category: DisciplineCategory;
  location: string;
  year: string;
  duration: string;
  imageUrl: string;
  imageAlt: string;
  headlineMetric: string;
  summary: string;
  brief: string;
  outcome: string;
  deliverables: string[];
  featured?: boolean;
}

export interface CapabilityItem {
  number: string;
  title: string;
  description: string;
  typicalScope: string;
  category: DisciplineCategory;
  span: 'wide' | 'narrow';
}

export interface ProcessStep {
  number: string;
  title: string;
  duration: string;
  description: string;
}

export const HERO_IMAGE = {
  url: '/src/assets/images/hero_studio_pavilion_1797955496870.jpg',
  alt: 'Sunlight illuminating an oak drafting table with architectural scale models inside Kestrel Studio.',
};

export const STUDIO_METRICS = [
  { label: 'Completed Commissions', value: '64', context: 'Built across 11 cities since 2016' },
  { label: 'Public Visitors Annually', value: '1.8M', context: 'Across civic & cultural venues' },
  { label: 'Average Engagement', value: '18 wks', context: 'From briefing through fabrication' },
  { label: 'Material Reuse Rate', value: '72%', context: 'Audited on 2025 architectural builds' },
];

export const CAPABILITIES: CapabilityItem[] = [
  {
    number: '01',
    title: 'Spatial Architecture',
    description:
      'Daylight-driven public libraries, studios, and adaptive-reuse interiors engineered for acoustic calm and long-term durability.',
    typicalScope: 'Feasibility · Concept Design · Construction Admin',
    category: 'Architecture',
    span: 'wide',
  },
  {
    number: '02',
    title: 'Product Systems',
    description:
      'Precision-machined hardware enclosures, furniture series, and modular civic fixtures built with honest metals and timber.',
    typicalScope: 'Industrial Design · Prototyping · DFM',
    category: 'Product',
    span: 'narrow',
  },
  {
    number: '03',
    title: 'Exhibition Design',
    description:
      'Restrained gallery architecture, stone plinth systems, and clear wayfinding tailored to permanent and touring museum collections.',
    typicalScope: 'Curatorial Layout · Lighting · Fabrication',
    category: 'Exhibition',
    span: 'narrow',
  },
  {
    number: '04',
    title: 'Civic Infrastructure',
    description:
      'Repeatable urban shelters, plazas, and transit wayfinding kits that reduce maintenance costs while bringing warmth to streetscapes.',
    typicalScope: 'Masterplanning · Kit-of-Parts · Pilot Builds',
    category: 'Architecture',
    span: 'wide',
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'nordic-civic-library',
    title: 'Harbor Street Civic Library',
    client: 'City of Portland Cultural Trust',
    category: 'Architecture',
    location: 'Portland, OR',
    year: '2025',
    duration: '14 months',
    imageUrl: '/src/assets/images/work_nordic_library_1797955498505.jpg',
    imageAlt: 'Modern public library reading hall with pale ash bookshelves, concrete floor, and skylights.',
    headlineMetric: '+42% weekly reading hall attendance',
    summary:
      'Reconfigured a former timber warehouse into a two-level public reading room anchored by north-facing skylights and acoustic ash shelving.',
    brief:
      'The municipal library needed to double seating capacity and eliminate harsh overhead glare without expanding the building footprint or exceeding a modest civic capital budget.',
    outcome:
      'Weekly attendance rose 42% within six months of opening, while passive daylighting cut daytime lighting electricity consumption by 38% year-over-year.',
    deliverables: [
      'Full architectural renovation across 1,850 m²',
      'Custom modular pale ash shelving and study tables',
      'Daylight modeling and acoustic ceiling integration',
      'Accessible wayfinding and signage family',
    ],
    featured: true,
  },
  {
    id: 'monolith-reference-monitor',
    title: 'Series IV Reference Monitor',
    client: 'Sora Acoustics',
    category: 'Product',
    location: 'Zurich, CH',
    year: '2025',
    duration: '7 months',
    imageUrl: '/src/assets/images/work_audio_monitor_1797955499338.jpg',
    imageAlt: 'Brushed aluminum and matte charcoal studio reference speaker resting on pale limestone.',
    headlineMetric: '31% lower enclosure resonance',
    summary:
      'An anodized aluminum nearfield studio speaker designed for mastering engineers, combining serviceable internal modules with zero exposed fasteners on the baffle.',
    brief:
      'Sora Acoustics asked for a flagship desktop monitor capable of competing with large studio towers while allowing owners to replace amplifiers and drivers over a 20-year lifecycle.',
    outcome:
      'Independent anechoic tests recorded a 31% reduction in cabinet resonance compared to the prior generation, and initial pre-orders sold out in 11 weeks.',
    deliverables: [
      'CNC-machined enclosure geometry and thermal ribs',
      'Custom knurled volume encoder and front port tooling',
      'Tool-free rear service plate architecture',
      'Production supplier handoff and finish specification',
    ],
  },
  {
    id: 'forms-in-ash-exhibition',
    title: 'Forms in Ash & Stone',
    client: 'Morrow Museum of Craft',
    category: 'Exhibition',
    location: 'Copenhagen, DK',
    year: '2024',
    duration: '5 months',
    imageUrl: '/src/assets/images/work_ceramic_exhibition_1797955499512.jpg',
    imageAlt: 'Minimalist museum gallery with white plaster walls, rough-hewn limestone plinths, and dark ceramic vessels.',
    headlineMetric: '68,000 visitors over 16 weeks',
    summary:
      'Temporary exhibition architecture displaying 48 stoneware vessels across split-face limestone plinths that were later returned directly to the quarry for reuse.',
    brief:
      'The curatorial team sought a quiet, daylight-calibrated gallery layout that kept focus on subtle surface glazes while generating zero landfill waste after deinstallation.',
    outcome:
      'Attracted 68,000 visitors across a 16-week run—24% above museum projections—and achieved 96% material recovery during gallery teardown.',
    deliverables: [
      'Spatial pacing and visitor sightline planning',
      'Quarried reusable limestone plinth specification',
      'Overhead louver daylight diffusion calibration',
      'Archival gallery labels and printed catalogue grid',
    ],
  },
  {
    id: 'civic-transit-canopy',
    title: 'Westline Transit Shelters',
    client: 'Metro Mobility Authority',
    category: 'Architecture',
    location: 'Vancouver, BC',
    year: '2024',
    duration: '11 months',
    imageUrl: '/src/assets/images/work_transit_shelter_1797955499482.jpg',
    imageAlt: 'Cantilevered blackened steel and warm cedar transit shelter illuminated softly at dusk.',
    headlineMetric: '19% faster station installation',
    summary:
      'A standardized blackened steel and western red cedar shelter kit rolled out across 18 arterial stops to improve evening visibility and weather protection.',
    brief:
      'Aging glass bus stops required frequent glazing replacement and felt dark during winter commutes. The transit authority wanted a warmer, durable modular shelter.',
    outcome:
      'Prefabricated steel roof decks shortened on-site curb installation by 19%, and recessed warm LED strips raised commuter comfort survey scores from 3.1 to 4.6 out of 5.',
    deliverables: [
      'Kit-of-parts structural steel and timber system',
      'Recessed vandal-resistant linear illumination',
      'Drainage, benching, and accessibility detailing',
      'Pilot fabrication oversight across 18 sites',
    ],
  },
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    number: '01',
    title: 'Site & Brief Audit',
    duration: 'Weeks 1–3',
    description:
      'We inspect the site, interview daily users, and align on measurable targets around light, durability, budget, and schedule.',
  },
  {
    number: '02',
    title: 'Spatial & Form Studies',
    duration: 'Weeks 4–8',
    description:
      'Physical basswood models, material boards, and costed drawings allow stakeholders to test proportions before locking engineering.',
  },
  {
    number: '03',
    title: 'Technical Detailing',
    duration: 'Weeks 9–14',
    description:
      'Complete fabrication packages, lighting schedules, and tolerance specs coordinated directly with structural engineers and fabricators.',
  },
  {
    number: '04',
    title: 'Build & Commissioning',
    duration: 'Weeks 15–18+',
    description:
      'On-site walkthroughs, finish approvals, and post-occupancy check-ins verify that every joint and fixture performs as specified.',
  },
];

export const TESTIMONIAL = {
  quote:
    'Before the renovation, our reading room sat half-empty after 3 PM because of glare and noise. Kestrel redesigned the skylight geometry and timber shelving inside our existing budget—attendance jumped 42% in the first six months.',
  author: 'Hannah Lindholm',
  role: 'Director of Facilities',
  organization: 'City of Portland Cultural Trust',
};
